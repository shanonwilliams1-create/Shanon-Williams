"""Configuration for the law firm contact crawler."""
from pathlib import Path
from pydantic_settings import BaseSettings

_PKG_DIR = Path(__file__).resolve().parent


class CrawlerConfig(BaseSettings):
    """Settings for the crawler. Override any field via .env or environment."""

    # --- Input / output ---
    input_csv: Path = _PKG_DIR / "input" / "firms.csv"
    output_csv: Path = _PKG_DIR / "output" / "firm_contacts.csv"

    # --- Politeness ---
    # Seconds to wait between requests to the SAME host. A site's own
    # Crawl-delay directive overrides this whenever it is larger.
    request_delay: float = 2.0
    # Random extra delay (0..jitter) added to every wait, so requests
    # don't arrive on a perfectly predictable cadence.
    delay_jitter: float = 0.75
    # How many DIFFERENT domains to work on at once. Requests within a
    # single domain are always serialized behind request_delay.
    max_concurrent_domains: int = 4

    # --- Scope ---
    # Homepage plus this many additional contact-ish pages per firm.
    max_pages_per_firm: int = 3
    request_timeout: float = 20.0
    max_retries: int = 2
    max_response_bytes: int = 3_000_000

    # --- Identity ---
    # Identify the crawler honestly and give site owners a way to reach you.
    # Replace the contact URL before running this against real sites.
    user_agent: str = (
        "LeadForgeFirmCrawler/1.0 "
        "(+https://leadforge.app/crawler; contact: crawler@leadforge.app)"
    )

    # --- Extraction ---
    phone_region: str = "US"

    class Config:
        env_file = ".env"
        env_prefix = "CRAWLER_"


config = CrawlerConfig()
