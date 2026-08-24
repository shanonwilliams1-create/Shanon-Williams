"""
Law firm contact crawler.

Reads a CSV of firm URLs, visits each firm's public website, and writes a
CSV of firm name / email / phone. Every input row produces an output row,
including failures, so coverage is visible rather than silently lost.

    python -m scraping.crawler --input firms.csv --output contacts.csv
"""
import argparse
import asyncio
import csv
import logging
import sys
from collections import Counter
from pathlib import Path
from typing import List, Optional

import httpx
from bs4 import BeautifulSoup

from .config import config
from .extract import (
    extract_emails,
    extract_firm_name,
    extract_phones,
    find_contact_links,
    format_national,
    rank_emails,
    registrable_domain,
)
from .fetcher import (
    NonPublicURL,
    PoliteFetcher,
    RobotsDisallowed,
    normalize_url,
)
from .models import CSV_COLUMNS, FetchStatus, FirmContact, FirmInput

logging.basicConfig(
    level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger("crawler")

# Accepted header names for the URL column, in order of preference.
URL_COLUMNS = ("url", "website", "site", "web", "domain", "homepage")
NAME_COLUMNS = ("name", "firm", "firm_name", "company", "organization")


def read_input(path: Path) -> List[FirmInput]:
    """Parse the input CSV. Tolerates several common column namings."""
    if not path.exists():
        raise FileNotFoundError(f"Input CSV not found: {path}")

    firms: List[FirmInput] = []
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if not reader.fieldnames:
            raise ValueError(f"{path} has no header row")

        lookup = {(f or "").strip().lower(): f for f in reader.fieldnames}
        url_col = next((lookup[c] for c in URL_COLUMNS if c in lookup), None)
        name_col = next((lookup[c] for c in NAME_COLUMNS if c in lookup), None)

        if url_col is None:
            raise ValueError(
                f"{path} needs a URL column. Looked for: {', '.join(URL_COLUMNS)}. "
                f"Found: {', '.join(reader.fieldnames)}"
            )

        for index, row in enumerate(reader, start=2):  # row 1 is the header
            raw_url = (row.get(url_col) or "").strip()
            if not raw_url:
                continue
            firms.append(
                FirmInput(
                    input_url=raw_url,
                    name_hint=(row.get(name_col) or "").strip() if name_col else None,
                    row_number=index,
                )
            )
    return firms


async def crawl_firm(fetcher: PoliteFetcher, firm: FirmInput) -> FirmContact:
    """Crawl one firm's public site and pull its contact details."""
    result = FirmContact(input_url=firm.input_url)

    start_url = normalize_url(firm.input_url)
    if not start_url:
        result.fetch_status = FetchStatus.INVALID_URL
        result.notes = "Could not parse a usable URL"
        return result

    result.domain = registrable_domain(start_url)

    try:
        homepage = await fetcher.fetch(start_url)
    except RobotsDisallowed:
        result.fetch_status = FetchStatus.ROBOTS_DISALLOWED
        result.notes = "robots.txt disallows crawling this site"
        logger.info("robots.txt disallows %s - skipping", start_url)
        return result
    except NonPublicURL:
        result.fetch_status = FetchStatus.INVALID_URL
        result.notes = "URL points at a private or transactional area"
        return result
    except httpx.TimeoutException:
        result.fetch_status = FetchStatus.TIMEOUT
        result.notes = f"No response within {config.request_timeout}s"
        return result
    except httpx.ConnectError as exc:
        result.fetch_status = FetchStatus.DNS_ERROR
        result.notes = f"Could not connect: {exc}"
        return result
    except httpx.HTTPError as exc:
        result.fetch_status = FetchStatus.HTTP_ERROR
        result.notes = str(exc)[:200]
        return result

    result.final_url = homepage.url
    result.http_status = homepage.status_code
    result.domain = registrable_domain(homepage.url)

    if homepage.status_code >= 400:
        result.fetch_status = FetchStatus.HTTP_ERROR
        result.notes = f"HTTP {homepage.status_code}"
        return result

    if not homepage.html:
        result.fetch_status = FetchStatus.NOINDEX
        result.notes = "Page is noindex or not HTML"
        return result

    result.pages_crawled = 1
    soup = BeautifulSoup(homepage.html, "html.parser")

    result.firm_name = extract_firm_name(soup, homepage.html, homepage.url, firm.name_hint)
    emails = extract_emails(soup, homepage.html, homepage.url)
    phones = extract_phones(soup, homepage.html, homepage.url)
    source_page = homepage.url if (emails or phones) else None

    # Follow a few contact/about pages, stopping as soon as we have both.
    if not (emails and phones):
        budget = max(0, config.max_pages_per_firm - 1)
        for link in find_contact_links(soup, homepage.url, budget):
            try:
                page = await fetcher.fetch(link)
            except (RobotsDisallowed, NonPublicURL):
                continue  # per-page robots decision, not a whole-site failure
            except httpx.HTTPError as exc:
                logger.debug("Skipping %s: %s", link, exc)
                continue

            if page.status_code >= 400 or not page.html:
                continue

            result.pages_crawled += 1
            page_soup = BeautifulSoup(page.html, "html.parser")

            new_emails = extract_emails(page_soup, page.html, page.url)
            new_phones = extract_phones(page_soup, page.html, page.url)
            if (new_emails and not emails) or (new_phones and not phones):
                source_page = source_page or page.url

            emails.extend(e for e in new_emails if e not in emails)
            phones.extend(p for p in new_phones if p not in phones)

            if emails and phones:
                break

    emails = rank_emails(emails, homepage.url)
    result.all_emails = emails
    result.all_phones = [format_national(p) for p in phones]
    result.email = emails[0] if emails else None
    result.phone = format_national(phones[0]) if phones else None
    result.source_page = source_page

    if not emails and not phones:
        result.fetch_status = FetchStatus.NO_CONTACT_FOUND
        result.notes = "Page fetched but no email or phone found"
    else:
        result.fetch_status = FetchStatus.OK
        missing = [
            label
            for label, values in (("email", emails), ("phone", phones))
            if not values
        ]
        if missing:
            result.notes = "No " + " or ".join(missing) + " found"

    return result


async def crawl_all(firms: List[FirmInput]) -> List[FirmContact]:
    """
    Crawl every firm. Concurrency applies across domains only; requests
    within a single domain stay serialized behind the per-host delay.
    """
    semaphore = asyncio.Semaphore(config.max_concurrent_domains)
    results: List[Optional[FirmContact]] = [None] * len(firms)
    done = 0
    total = len(firms)

    async with PoliteFetcher() as fetcher:

        async def worker(index: int, firm: FirmInput) -> None:
            nonlocal done
            async with semaphore:
                try:
                    results[index] = await crawl_firm(fetcher, firm)
                except Exception as exc:  # never let one bad site kill the run
                    logger.warning("Unexpected error on %s: %s", firm.input_url, exc)
                    results[index] = FirmContact(
                        input_url=firm.input_url,
                        fetch_status=FetchStatus.HTTP_ERROR,
                        notes=f"Unexpected error: {exc}"[:200],
                    )
            done += 1
            logger.info("[%d/%d] %s", done, total, firm.input_url)

        await asyncio.gather(
            *(worker(i, firm) for i, firm in enumerate(firms))
        )

    return [r for r in results if r is not None]


def write_output(results: List[FirmContact], path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=CSV_COLUMNS)
        writer.writeheader()
        for result in results:
            writer.writerow(result.to_csv_row())


def summarize(results: List[FirmContact]) -> None:
    counts = Counter(r.fetch_status.value for r in results)
    with_email = sum(1 for r in results if r.email)
    with_phone = sum(1 for r in results if r.phone)

    logger.info("--- Crawl summary ---")
    logger.info("Firms processed : %d", len(results))
    logger.info("With email      : %d", with_email)
    logger.info("With phone      : %d", with_phone)
    for status, count in counts.most_common():
        logger.info("  %-20s %d", status, count)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Crawl law firm websites for public contact details."
    )
    parser.add_argument("--input", type=Path, default=config.input_csv)
    parser.add_argument("--output", type=Path, default=config.output_csv)
    parser.add_argument(
        "--delay",
        type=float,
        help=f"Seconds between requests to one host (default {config.request_delay})",
    )
    parser.add_argument(
        "--concurrency",
        type=int,
        help=f"Domains crawled at once (default {config.max_concurrent_domains})",
    )
    parser.add_argument(
        "--max-pages",
        type=int,
        help=f"Pages per firm (default {config.max_pages_per_firm})",
    )
    args = parser.parse_args()

    if args.delay is not None:
        config.request_delay = args.delay
    if args.concurrency is not None:
        config.max_concurrent_domains = args.concurrency
    if args.max_pages is not None:
        config.max_pages_per_firm = args.max_pages

    try:
        firms = read_input(args.input)
    except (FileNotFoundError, ValueError) as exc:
        logger.error("%s", exc)
        return 1

    if not firms:
        logger.error("No usable rows in %s", args.input)
        return 1

    logger.info(
        "Crawling %d firms (delay %.1fs/host, %d domains at a time, %d pages max)",
        len(firms),
        config.request_delay,
        config.max_concurrent_domains,
        config.max_pages_per_firm,
    )

    results = asyncio.run(crawl_all(firms))
    write_output(results, args.output)
    summarize(results)
    logger.info("Wrote %d rows to %s", len(results), args.output)
    return 0


if __name__ == "__main__":
    sys.exit(main())
