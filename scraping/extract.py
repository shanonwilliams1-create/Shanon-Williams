"""
Extraction of firm name, email, and phone from a public page.

Strategy is always structured-data-first, regex-last:
  name  : JSON-LD Organization/LegalService -> og:site_name -> <title> -> domain
  email : JSON-LD -> mailto: links -> visible-text regex
  phone : JSON-LD telephone -> tel: links -> phonenumbers matcher
"""
import logging
import re
from typing import Iterable, List, Optional, Tuple
from urllib.parse import unquote, urljoin, urlparse

import extruct
import phonenumbers
import tldextract
from bs4 import BeautifulSoup

from .config import config
from .fetcher import CONTACT_HINTS, is_public_url

logger = logging.getLogger("crawler.extract")

EMAIL_RE = re.compile(r"[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}")

# Addresses that match the regex but are never a firm contact: image files
# caught by the @2x convention, placeholder domains, and vendor/tracking noise.
EMAIL_JUNK = re.compile(
    r"(@(example|test|domain|yourdomain|email|sentry|wixpress|godaddy|squarespace|"
    r"sentry\.io|wix|shopify|cloudflare)\.)|"
    r"(\.(png|jpe?g|gif|svg|webp|css|js)$)|"
    r"(^[0-9a-f]{16,}@)|(@\d+x\.)|(@sentry)",
    re.IGNORECASE,
)

# Schema.org types that identify the firm itself.
ORG_TYPES = {
    "organization",
    "legalservice",
    "attorney",
    "localbusiness",
    "professionalservice",
    "corporation",
}

# Trailing page-title boilerplate to strip off a firm name.
TITLE_NOISE = re.compile(
    r"\s*[|\-–—:]\s*(home|homepage|contact(\s*us)?|about(\s*us)?|"
    r"attorneys?(\s*at\s*law)?|lawyers?|law\s*(firm|office|group)|welcome|"
    r"official\s*site|blog|news|practice\s*areas?)\s*$",
    re.IGNORECASE,
)

# Leading boilerplate: "Welcome to Smith Law", "Contact Us | Smith Law".
TITLE_LEAD_NOISE = re.compile(
    r"^\s*(welcome\s+to\s+|"
    r"(home|homepage|contact(\s*us)?|about(\s*us)?|our\s*team|"
    r"attorneys?|lawyers?|practice\s*areas?)\s*[|\-–—:]\s*)",
    re.IGNORECASE,
)


def registrable_domain(url: str) -> str:
    """example.co.uk from https://www.example.co.uk/contact"""
    ext = tldextract.extract(url)
    return ".".join(p for p in (ext.domain, ext.suffix) if p)


def same_domain(a: str, b: str) -> bool:
    return registrable_domain(a) == registrable_domain(b)


# --- structured data --------------------------------------------------


def _jsonld_objects(html: str, url: str) -> List[Tuple[int, dict]]:
    """
    All JSON-LD / microdata objects on the page as (depth, object) pairs.

    Depth matters: a multi-office firm nests a LocalBusiness per office
    inside its top-level Organization, and the office name ("Berlin") is
    not the firm name.
    """
    try:
        data = extruct.extract(
            html, base_url=url, syntaxes=["json-ld", "microdata"], uniform=True
        )
    except Exception as exc:
        logger.debug("Structured-data parse failed for %s: %s", url, exc)
        return []

    objects: List[Tuple[int, dict]] = []

    def walk(node, depth: int):
        if isinstance(node, dict):
            objects.append((depth, node))
            for value in node.values():
                walk(value, depth + 1)
        elif isinstance(node, list):
            for item in node:
                walk(item, depth)  # list position isn't nesting

    for syntax in ("json-ld", "microdata"):
        walk(data.get(syntax, []), 0)
    return objects


def _org_types(obj: dict) -> List[str]:
    raw_type = obj.get("@type") or obj.get("type") or ""
    types = raw_type if isinstance(raw_type, list) else [raw_type]
    return [str(t).split("/")[-1].lower() for t in types]


def _is_org(obj: dict) -> bool:
    return any(t in ORG_TYPES for t in _org_types(obj))


def _name_rank(obj: dict, url: str) -> Tuple[int, int]:
    """Lower sorts better, among organizations at the same nesting depth."""
    types = _org_types(obj)
    # A bare LocalBusiness is usually one office; the others name the firm.
    generic = 1 if ("localbusiness" in types and len(set(types) & ORG_TYPES) == 1) else 0
    # An object whose own url matches the site we're on is more likely the firm.
    own_url = obj.get("url")
    off_site = 1
    if isinstance(own_url, str) and own_url.strip():
        off_site = 0 if same_domain(own_url, url) else 1
    return (generic, off_site)


def from_structured_data(html: str, url: str) -> Tuple[Optional[str], List[str], List[str]]:
    """Returns (name, emails, phones) found in schema.org markup."""
    emails: List[str] = []
    phones: List[str] = []
    orgs: List[Tuple[int, dict]] = []

    for depth, obj in _jsonld_objects(html, url):
        if not _is_org(obj):
            continue
        orgs.append((depth, obj))

        # Contact details are collected from every office, not just the firm.
        for key, sink in (("email", emails), ("telephone", phones)):
            value = obj.get(key)
            if isinstance(value, str):
                sink.append(value)
            elif isinstance(value, list):
                sink.extend(v for v in value if isinstance(v, str))

    # Only the shallowest organizations are candidates for the firm name.
    # Anything nested inside one is a branch office or department -- a firm
    # with an unnamed top-level Organization should fall through to
    # og:site_name rather than get named after whichever office sorts first.
    name: Optional[str] = None
    if orgs:
        top_depth = min(depth for depth, _ in orgs)
        top_level = [obj for depth, obj in orgs if depth == top_depth]
        named = [
            (_name_rank(obj, url), obj["name"].strip())
            for obj in top_level
            if isinstance(obj.get("name"), str) and obj["name"].strip()
        ]
        if named:
            named.sort(key=lambda pair: pair[0])
            name = named[0][1]

    return name, emails, phones


# --- name -------------------------------------------------------------


def extract_firm_name(
    soup: BeautifulSoup, html: str, url: str, name_hint: Optional[str] = None
) -> Optional[str]:
    structured_name, _, _ = from_structured_data(html, url)
    if structured_name:
        return _clean_name(structured_name)

    og = soup.find("meta", attrs={"property": "og:site_name"})
    if og and og.get("content", "").strip():
        return _clean_name(og["content"])

    app_name = soup.find("meta", attrs={"name": "application-name"})
    if app_name and app_name.get("content", "").strip():
        return _clean_name(app_name["content"])

    if soup.title and soup.title.string:
        cleaned = _clean_name(soup.title.string)
        if cleaned:
            return cleaned

    if name_hint and name_hint.strip():
        return name_hint.strip()

    return registrable_domain(url) or None


def _clean_name(raw: str) -> Optional[str]:
    name = " ".join(raw.split())
    # Strip boilerplate repeatedly: "Welcome to Smith Law | Attorneys | Home"
    for _ in range(3):
        stripped = TITLE_LEAD_NOISE.sub("", TITLE_NOISE.sub("", name))
        if stripped == name:
            break
        name = stripped
    name = name.strip(" |-–—:")
    return name or None


# --- email ------------------------------------------------------------


def _valid_email(candidate: str) -> bool:
    candidate = candidate.strip().strip(".,;:()<>[]").lower()
    if not candidate or EMAIL_JUNK.search(candidate):
        return False
    return bool(EMAIL_RE.fullmatch(candidate))


def extract_emails(soup: BeautifulSoup, html: str, url: str) -> List[str]:
    found: List[str] = []

    _, structured_emails, _ = from_structured_data(html, url)
    found.extend(structured_emails)

    # mailto: links are the most reliable signal and survive text obfuscation.
    for link in soup.select('a[href^="mailto:"]'):
        href = unquote(link.get("href", ""))
        address = href[len("mailto:") :].split("?")[0]
        found.extend(part for part in address.split(",") if part)

    # Visible text last -- least reliable, most false positives.
    for match in EMAIL_RE.finditer(soup.get_text(" ", strip=True)):
        found.append(match.group(0))

    return _dedupe(
        e.strip().strip(".,;:()<>[]").lower() for e in found if _valid_email(e)
    )


def rank_emails(emails: List[str], url: str) -> List[str]:
    """Firm-level addresses on the firm's own domain sort first."""
    site_domain = registrable_domain(url)
    role_prefixes = (
        "info",
        "contact",
        "intake",
        "inquiries",
        "enquiries",
        "hello",
        "office",
        "mail",
        "reception",
        "admin",
        "newclients",
    )

    def score(email: str) -> Tuple[int, int, str]:
        local, _, domain = email.partition("@")
        on_site = 0 if registrable_domain("https://" + domain) == site_domain else 1
        is_role = 0 if local.split("+")[0] in role_prefixes else 1
        return (on_site, is_role, email)

    return sorted(emails, key=score)


# --- phone ------------------------------------------------------------


def extract_phones(soup: BeautifulSoup, html: str, url: str) -> List[str]:
    raw: List[str] = []

    _, _, structured_phones = from_structured_data(html, url)
    raw.extend(structured_phones)

    for link in soup.select('a[href^="tel:"]'):
        raw.append(unquote(link.get("href", ""))[len("tel:") :])

    parsed: List[str] = []
    for candidate in raw:
        formatted = _normalize_phone(candidate)
        if formatted:
            parsed.append(formatted)

    # phonenumbers' matcher over visible text validates as it goes, so it
    # skips the case numbers, dates, and prices a bare regex would catch.
    text = soup.get_text(" ", strip=True)
    try:
        for match in phonenumbers.PhoneNumberMatcher(text, config.phone_region):
            parsed.append(
                phonenumbers.format_number(
                    match.number, phonenumbers.PhoneNumberFormat.E164
                )
            )
    except Exception as exc:
        logger.debug("Phone matching failed for %s: %s", url, exc)

    return _dedupe(parsed)


def _normalize_phone(candidate: str) -> Optional[str]:
    try:
        number = phonenumbers.parse(candidate, config.phone_region)
    except phonenumbers.NumberParseException:
        return None
    if not phonenumbers.is_valid_number(number):
        return None
    return phonenumbers.format_number(number, phonenumbers.PhoneNumberFormat.E164)


def format_national(e164: str) -> str:
    """(512) 555-0134 for display, falling back to the E.164 form."""
    try:
        number = phonenumbers.parse(e164, None)
        return phonenumbers.format_number(
            number, phonenumbers.PhoneNumberFormat.NATIONAL
        )
    except Exception:
        return e164


# --- link discovery ---------------------------------------------------


def find_contact_links(soup: BeautifulSoup, base_url: str, limit: int) -> List[str]:
    """Same-domain contact/about pages worth visiting, best first."""
    scored: List[Tuple[int, str]] = []
    seen = set()

    for link in soup.find_all("a", href=True):
        href = link["href"].strip()
        if href.startswith(("mailto:", "tel:", "javascript:", "#")):
            continue

        absolute = urljoin(base_url, href).split("#")[0].rstrip("/")
        if not absolute or absolute in seen:
            continue
        if not same_domain(absolute, base_url) or not is_public_url(absolute):
            continue
        if urlparse(absolute).path in ("", "/"):
            continue  # that's the homepage we already have

        haystack = f"{urlparse(absolute).path} {link.get_text(' ', strip=True)}"
        if not CONTACT_HINTS.search(haystack):
            continue

        seen.add(absolute)
        # A literal /contact page beats an /about page for our purposes.
        priority = 0 if re.search(r"contact", haystack, re.IGNORECASE) else 1
        scored.append((priority, absolute))

    scored.sort(key=lambda pair: (pair[0], len(pair[1])))
    return [url for _, url in scored[:limit]]


def _dedupe(items: Iterable[str]) -> List[str]:
    seen = set()
    result = []
    for item in items:
        if item and item not in seen:
            seen.add(item)
            result.append(item)
    return result
