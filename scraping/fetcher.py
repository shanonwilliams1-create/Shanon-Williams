"""
Polite HTTP fetching: robots.txt enforcement, per-host rate limiting,
and public-page-only guards.

Rules enforced here, with no override switch:
  * robots.txt is fetched once per host and consulted before EVERY request.
  * A site's own Crawl-delay wins whenever it is longer than our default.
  * Requests to one host are strictly serialized behind that delay.
  * GET only. No cookies, no credentials, no form submission.
  * URLs that look like private/authenticated areas are never requested.
  * Pages marked noindex are fetched but not harvested.
"""
import asyncio
import logging
import random
import re
from typing import Dict, Optional
from urllib.parse import urljoin, urlparse, urlunparse

import httpx
from protego import Protego
from tenacity import retry, retry_if_exception_type, stop_after_attempt, wait_exponential

from .config import config
from .models import PageContent

logger = logging.getLogger("crawler.fetcher")

# Path fragments that indicate a private or transactional area. We do not
# request these even when robots.txt would permit it -- "public pages only"
# is a stricter promise than robots.txt makes.
NON_PUBLIC_PATTERNS = re.compile(
    r"/(login|log-in|signin|sign-in|logout|register|portal|client-?portal|"
    r"account|admin|wp-admin|wp-login|dashboard|payment|pay-?online|checkout|"
    r"cart|billing|invoice|secure|myaccount|intranet)(/|$)",
    re.IGNORECASE,
)

# Link text / hrefs worth following beyond the homepage.
CONTACT_HINTS = re.compile(
    r"(contact|about|our-?team|attorneys?|lawyers?|our-?firm|the-?firm|"
    r"who-?we-?are|meet-?the-?team|locations?|offices?)",
    re.IGNORECASE,
)

NOINDEX_META = re.compile(
    r"<meta[^>]+name=.robots.[^>]+content=.[^\"']*noindex",
    re.IGNORECASE,
)


class RobotsDisallowed(Exception):
    """Raised when robots.txt forbids a URL."""


class NonPublicURL(Exception):
    """Raised when a URL looks like a private/authenticated area."""


def normalize_url(raw: str) -> Optional[str]:
    """Clean a user-supplied URL. Returns None if it isn't usable."""
    if not raw or not raw.strip():
        return None
    candidate = raw.strip().strip('"').strip("'")
    if not re.match(r"^https?://", candidate, re.IGNORECASE):
        candidate = "https://" + candidate.lstrip("/")
    parsed = urlparse(candidate)
    if not parsed.netloc or "." not in parsed.netloc:
        return None
    # Drop fragments and any query string; we only want plain public pages.
    return urlunparse((parsed.scheme, parsed.netloc, parsed.path or "/", "", "", ""))


def is_public_url(url: str) -> bool:
    """False for URLs that look like private or transactional areas."""
    return not NON_PUBLIC_PATTERNS.search(urlparse(url).path or "")


def has_noindex(html: str, headers: httpx.Headers) -> bool:
    """Respect noindex in both the X-Robots-Tag header and a meta tag."""
    if "noindex" in headers.get("x-robots-tag", "").lower():
        return True
    return bool(NOINDEX_META.search(html[:20000]))


class PoliteFetcher:
    """
    One instance per crawl run. Shares the robots cache and the per-host
    locks across every domain being worked on.
    """

    def __init__(self) -> None:
        self._client: Optional[httpx.AsyncClient] = None
        self._robots: Dict[str, Optional[Protego]] = {}
        self._robots_locks: Dict[str, asyncio.Lock] = {}
        self._host_locks: Dict[str, asyncio.Lock] = {}
        self._last_request: Dict[str, float] = {}

    async def __aenter__(self) -> "PoliteFetcher":
        self._client = httpx.AsyncClient(
            timeout=config.request_timeout,
            follow_redirects=True,
            headers={
                "User-Agent": config.user_agent,
                "Accept": "text/html,application/xhtml+xml",
                "Accept-Language": "en-US,en;q=0.9",
            },
            # No cookie jar and no auth: we only ever see anonymous public pages.
            cookies=None,
        )
        return self

    async def __aexit__(self, *exc_info) -> None:
        if self._client:
            await self._client.aclose()

    # --- robots.txt ---------------------------------------------------

    def _host_key(self, url: str) -> str:
        parsed = urlparse(url)
        return f"{parsed.scheme}://{parsed.netloc}"

    async def _get_robots(self, url: str) -> Optional[Protego]:
        """Fetch and cache robots.txt for this host. None means none published."""
        host = self._host_key(url)
        if host in self._robots:
            return self._robots[host]

        lock = self._robots_locks.setdefault(host, asyncio.Lock())
        async with lock:
            if host in self._robots:  # filled while we waited
                return self._robots[host]
            parser: Optional[Protego] = None
            try:
                resp = await self._client.get(urljoin(host, "/robots.txt"))
                if resp.status_code == 200 and resp.text.strip():
                    parser = Protego.parse(resp.text)
                    logger.debug("Loaded robots.txt for %s", host)
                elif resp.status_code in (401, 403):
                    # Access to robots.txt itself is restricted. The
                    # conservative reading is that the site is off limits.
                    parser = Protego.parse("User-agent: *\nDisallow: /")
                    logger.info(
                        "robots.txt restricted at %s - treating site as disallowed", host
                    )
            except Exception as exc:
                logger.debug("Could not fetch robots.txt for %s: %s", host, exc)
            self._robots[host] = parser
            return parser

    async def can_fetch(self, url: str) -> bool:
        robots = await self._get_robots(url)
        if robots is None:
            return True  # No robots.txt published means no restrictions.
        return robots.can_fetch(url, config.user_agent)

    async def _crawl_delay(self, url: str) -> float:
        """The site's declared delay, or our default -- whichever is longer."""
        robots = await self._get_robots(url)
        declared = None
        if robots is not None:
            try:
                declared = robots.crawl_delay(config.user_agent)
            except Exception:
                declared = None
        base = max(float(declared or 0.0), config.request_delay)
        return base + random.uniform(0, config.delay_jitter)

    # --- fetching -----------------------------------------------------

    async def _wait_turn(self, url: str) -> None:
        """Space out requests to a single host."""
        host = self._host_key(url)
        delay = await self._crawl_delay(url)
        loop = asyncio.get_running_loop()
        last = self._last_request.get(host)
        if last is not None:
            elapsed = loop.time() - last
            if elapsed < delay:
                await asyncio.sleep(delay - elapsed)
        self._last_request[host] = loop.time()

    @retry(
        stop=stop_after_attempt(config.max_retries + 1),
        wait=wait_exponential(multiplier=2, min=2, max=15),
        retry=retry_if_exception_type((httpx.TimeoutException, httpx.NetworkError)),
        reraise=True,
    )
    async def _get(self, url: str) -> httpx.Response:
        return await self._client.get(url)

    async def fetch(self, url: str) -> PageContent:
        """
        Fetch one public page.

        Raises NonPublicURL, RobotsDisallowed, or an httpx error.
        """
        if not is_public_url(url):
            raise NonPublicURL(url)
        if not await self.can_fetch(url):
            raise RobotsDisallowed(url)

        host = self._host_key(url)
        lock = self._host_locks.setdefault(host, asyncio.Lock())
        # Holding the lock across the request keeps one host strictly serial.
        async with lock:
            await self._wait_turn(url)
            resp = await self._get(url)
            # A redirect (bare domain -> www, http -> https) lands on a
            # different host key. Stamp that one too, or the next request
            # to the redirect target skips its delay entirely.
            final_host = self._host_key(str(resp.url))
            if final_host != host:
                self._last_request[final_host] = asyncio.get_running_loop().time()

        # Re-check robots against where we actually landed: a redirect can
        # cross into a path or host the original check never covered.
        if str(resp.url) != url:
            if not is_public_url(str(resp.url)):
                raise NonPublicURL(str(resp.url))
            if not await self.can_fetch(str(resp.url)):
                raise RobotsDisallowed(str(resp.url))

        content_type = resp.headers.get("content-type", "")
        if "html" not in content_type.lower():
            return PageContent(url=str(resp.url), html="", status_code=resp.status_code)

        html = resp.text
        if len(html.encode("utf-8", "ignore")) > config.max_response_bytes:
            html = html[: config.max_response_bytes]

        if has_noindex(html, resp.headers):
            logger.info("Skipping %s (noindex)", url)
            return PageContent(url=str(resp.url), html="", status_code=resp.status_code)

        return PageContent(url=str(resp.url), html=html, status_code=resp.status_code)
