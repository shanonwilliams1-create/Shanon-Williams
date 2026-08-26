# Law Firm Contact Crawler

Reads a CSV of law firm URLs, visits each firm's **public** website, and writes a
CSV of firm name, email, and phone number.

## Setup

```bash
pip install -r scraping/requirements.txt
```

## Usage

```bash
python -m scraping.crawler --input firms.csv --output contacts.csv
```

Options: `--delay` (seconds between requests to one host), `--concurrency`
(domains at a time), `--max-pages` (pages per firm). Anything not passed on the
command line comes from `scraping/config.py`, overridable via `.env` with a
`CRAWLER_` prefix (e.g. `CRAWLER_REQUEST_DELAY=5`).

## Input format

A header row with a URL column. `url`, `website`, `site`, `web`, `domain`, and
`homepage` are all accepted. An optional name column (`name`, `firm`,
`firm_name`, `company`) is used as a fallback if the site doesn't state its own
name. See `input/firms.example.csv`.

```csv
url,name
https://www.example-law-firm.com,Example Law Firm LLP
example-attorneys.com,
```

Bare domains are fine — `https://` is added automatically.

## Output format

One row per input row, **including failures**, so coverage is visible rather
than silently dropped.

| Column | Description |
|---|---|
| `input_url` | The URL as it appeared in your CSV |
| `final_url` | Where it landed after redirects |
| `domain` | Registrable domain |
| `firm_name` | Best available name |
| `email` / `phone` | Primary contact, best-ranked |
| `all_emails` / `all_phones` | Everything found, `; ` separated |
| `source_page` | Page the contact details came from |
| `http_status` | HTTP status of the homepage |
| `fetch_status` | Outcome — see below |
| `pages_crawled` | Pages visited for this firm |
| `crawled_at` | UTC timestamp |
| `notes` | Detail on partial results and failures |

`fetch_status` is one of `ok`, `robots_disallowed`, `no_contact_found`,
`http_error`, `timeout`, `dns_error`, `invalid_url`, `noindex`.

## How it stays polite

These are enforced in `fetcher.py` and there is no override flag:

- **robots.txt** is fetched once per host, cached, and checked before *every*
  request via [Protego](https://github.com/scrapy/protego) — the same parser
  Scrapy uses, which handles wildcards correctly. A site whose robots.txt is
  itself behind auth (401/403) is treated as fully disallowed.
- **Crawl-delay** declared by a site wins whenever it's longer than the
  configured default (2s). Random jitter is added so requests don't arrive on a
  predictable cadence.
- **One host at a time.** Concurrency (default 4) applies *across* domains only;
  requests to a single host are serialized behind the delay.
- **Public pages only.** GET only — never POST or form submission. No cookies,
  no credentials, no login. URLs matching `/login`, `/portal`, `/client`,
  `/admin`, `/account`, `/pay`, `/checkout` and similar are never requested,
  even where robots.txt would allow them. `noindex` is respected in both the
  `X-Robots-Tag` header and the `<meta name="robots">` tag.
- **Stays on the firm's own domain.** Contact-page discovery never leaves the
  registrable domain.
- **Identifies itself.** The User-Agent names the crawler and carries a contact
  URL. Change `user_agent` in `config.py` to your own before running this
  against real sites — site owners should be able to reach you.

## How extraction works

Structured data first, regex last:

| Field | Priority |
|---|---|
| Name | JSON-LD `Organization`/`LegalService`/`Attorney` → `og:site_name` → `application-name` → cleaned `<title>` → CSV name hint → domain |
| Email | JSON-LD `email` → `mailto:` links → visible-text regex |
| Phone | JSON-LD `telephone` → `tel:` links → `phonenumbers` matcher |

Emails are ranked so firm-level addresses on the firm's own domain
(`info@`, `contact@`, `intake@`, …) sort ahead of personal or off-domain ones.
Junk that matches an email regex but never is one — image files caught by the
`@2x` convention, `example.com`, vendor/tracking addresses — is filtered out.

Phones go through Google's libphonenumber (`phonenumbers`), which validates as
it matches. A bare regex would happily return case numbers, dates, and dollar
amounts; this doesn't. Output is E.164 internally, formatted nationally in the
CSV. Set `CRAWLER_PHONE_REGION` for non-US firms.

The crawler visits the homepage, then up to `max_pages_per_firm - 1` contact or
about pages, stopping early once it has both an email and a phone.

## Files

| File | Role |
|---|---|
| `crawler.py` | Entry point — CSV in, crawl orchestration, CSV out |
| `fetcher.py` | robots.txt gate, per-host rate limiting, public-page guards |
| `extract.py` | Firm name / email / phone extraction and link discovery |
| `models.py` | `FirmInput`, `FirmContact`, `FetchStatus` |
| `config.py` | All tunables |

## Before you run this at scale

Two things live outside what the code enforces:

- Some sites' terms of service prohibit automated access even where robots.txt
  permits it. Worth checking for any firm you're specifically targeting.
- If you're sending commercial email to what you collect, CAN-SPAM requires a
  valid physical postal address and a working opt-out in every message.
