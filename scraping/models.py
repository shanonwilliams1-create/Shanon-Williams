"""Data models for the law firm contact crawler."""
from datetime import datetime, timezone
from enum import Enum
from typing import List, Optional

from pydantic import BaseModel, Field


class FetchStatus(str, Enum):
    """Outcome of attempting to crawl one firm. Every input row gets one."""

    OK = "ok"
    ROBOTS_DISALLOWED = "robots_disallowed"
    NO_CONTACT_FOUND = "no_contact_found"
    HTTP_ERROR = "http_error"
    TIMEOUT = "timeout"
    DNS_ERROR = "dns_error"
    INVALID_URL = "invalid_url"
    NOINDEX = "noindex"


class FirmInput(BaseModel):
    """One row of the input CSV."""

    input_url: str
    name_hint: Optional[str] = None
    row_number: int


class PageContent(BaseModel):
    """A single fetched public page."""

    url: str
    html: str
    status_code: int


class FirmContact(BaseModel):
    """One row of the output CSV."""

    input_url: str
    final_url: Optional[str] = None
    domain: Optional[str] = None
    firm_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    all_emails: List[str] = Field(default_factory=list)
    all_phones: List[str] = Field(default_factory=list)
    source_page: Optional[str] = None
    http_status: Optional[int] = None
    fetch_status: FetchStatus = FetchStatus.NO_CONTACT_FOUND
    pages_crawled: int = 0
    crawled_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    notes: Optional[str] = None

    def to_csv_row(self) -> dict:
        """Flatten to plain strings for csv.DictWriter."""
        return {
            "input_url": self.input_url,
            "final_url": self.final_url or "",
            "domain": self.domain or "",
            "firm_name": self.firm_name or "",
            "email": self.email or "",
            "phone": self.phone or "",
            "all_emails": "; ".join(self.all_emails),
            "all_phones": "; ".join(self.all_phones),
            "source_page": self.source_page or "",
            "http_status": self.http_status if self.http_status is not None else "",
            "fetch_status": self.fetch_status.value,
            "pages_crawled": self.pages_crawled,
            "crawled_at": self.crawled_at.isoformat(timespec="seconds"),
            "notes": self.notes or "",
        }


CSV_COLUMNS = [
    "input_url",
    "final_url",
    "domain",
    "firm_name",
    "email",
    "phone",
    "all_emails",
    "all_phones",
    "source_page",
    "http_status",
    "fetch_status",
    "pages_crawled",
    "crawled_at",
    "notes",
]
