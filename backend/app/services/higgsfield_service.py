"""
Higgsfield / Artlist API service — video generation for book trailers
"""
import logging
import httpx
from app.config import settings

logger = logging.getLogger("leadforge.higgsfield")

HIGGSFIELD_API_BASE = "https://api.higgsfield.ai/v1"


def _headers():
    return {
        "Authorization": f"Bearer {settings.higgsfield_api_key}",
        "Content-Type": "application/json",
    }


# ── Pricing ──────────────────────────────────────────────────────────────────

PRICING = {
    15: 3000,   # $30.00
    45: 9000,   # $90.00
    90: 18000,  # $180.00
}
SOCIAL_PACK_CENTS = 800  # $8.00

VALID_LENGTHS = list(PRICING.keys())


def calculate_price(length_seconds: int, social_pack: bool) -> int:
    if length_seconds not in PRICING:
        raise ValueError(f"Invalid length. Must be one of {VALID_LENGTHS}")
    total = PRICING[length_seconds]
    if social_pack:
        total += SOCIAL_PACK_CENTS
    return total


# ── Video generation prompt builder ──────────────────────────────────────────

def build_trailer_prompt(book_title: str, description: str | None, length_seconds: int) -> str:
    base = f'Cinematic book trailer for "{book_title}".'
    if description:
        base += f" {description.strip()}"
    base += (
        " Dramatic atmospheric lighting, slow cinematic camera movements, "
        "text on screen reveals the title. Professional, compelling, emotionally resonant. "
        "No dialogue, music-driven pacing."
    )
    return base


# ── API calls ─────────────────────────────────────────────────────────────────

async def upload_image(image_path: str, filename: str) -> str:
    """Upload a cover image and return its Higgsfield asset ID."""
    async with httpx.AsyncClient(timeout=60.0) as client:
        with open(image_path, "rb") as f:
            files = {"file": (filename, f, "image/jpeg")}
            resp = await client.post(
                f"{HIGGSFIELD_API_BASE}/assets/upload",
                headers={"Authorization": f"Bearer {settings.higgsfield_api_key}"},
                files=files,
            )
        resp.raise_for_status()
        data = resp.json()
        return data.get("assetId") or data.get("id") or data["asset_id"]


async def generate_video(
    prompt: str,
    length_seconds: int,
    cover_asset_id: str | None = None,
) -> str:
    """Submit a generation job and return the generation ID."""
    payload: dict = {
        "prompt": prompt,
        "duration": length_seconds,
        "aspect_ratio": "16:9",
    }
    if cover_asset_id:
        payload["input"] = {"assetId": cover_asset_id}

    async with httpx.AsyncClient(timeout=60.0) as client:
        resp = await client.post(
            f"{HIGGSFIELD_API_BASE}/videos/generate",
            headers=_headers(),
            json=payload,
        )
        resp.raise_for_status()
        data = resp.json()
        return data.get("generationId") or data.get("id") or data["generation_id"]


async def get_generation_status(generation_id: str) -> dict:
    """
    Poll generation status.
    Returns dict with keys: status, video_url, error
    status values: queued | processing | completed | failed
    """
    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.get(
            f"{HIGGSFIELD_API_BASE}/videos/{generation_id}",
            headers=_headers(),
        )
        resp.raise_for_status()
        data = resp.json()

    status = data.get("status", "queued")
    video_url = None

    if status == "completed":
        outputs = data.get("outputs") or data.get("results") or []
        if isinstance(outputs, list) and outputs:
            video_url = outputs[0].get("url") or outputs[0].get("video_url")
        elif isinstance(data.get("output"), dict):
            video_url = data["output"].get("url")
        else:
            video_url = data.get("video_url") or data.get("url")

    return {
        "status": status,
        "video_url": video_url,
        "error": data.get("error") or data.get("error_message"),
    }


async def get_balance() -> dict:
    """Return current credit balance."""
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(
            f"{HIGGSFIELD_API_BASE}/account/balance",
            headers=_headers(),
        )
        resp.raise_for_status()
        return resp.json()
