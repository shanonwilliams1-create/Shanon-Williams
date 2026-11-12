"""
Video Trailers router — /api/video-trailers
Book trailer generation service: order, generate, deliver.
"""
import os
import uuid
import asyncio
import logging
from datetime import datetime
from typing import List

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, BackgroundTasks
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel as PydanticBase

from app.database import get_db
from app.middleware.auth_middleware import get_current_user
from app.models.user import User
from app.models.video_order import VideoOrder
from app.services import higgsfield_service as hf

logger = logging.getLogger("leadforge.video_trailers")

router = APIRouter(prefix="/video-trailers", tags=["video-trailers"])

UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "../../../uploads/covers")
os.makedirs(UPLOAD_DIR, exist_ok=True)


# ── Schemas ──────────────────────────────────────────────────────────────────

class PricingTier(PydanticBase):
    length_seconds: int
    price_cents: int
    price_display: str
    label: str
    description: str


class PricingResponse(PydanticBase):
    tiers: List[PricingTier]
    social_pack_cents: int
    social_pack_display: str
    social_pack_description: str


class OrderResponse(PydanticBase):
    id: str
    book_title: str
    book_description: str | None
    video_length_seconds: int
    social_pack: bool
    price_cents: int
    price_display: str
    status: str
    video_url_master: str | None
    video_url_vertical: str | None
    video_url_square: str | None
    video_url_horizontal: str | None
    error_message: str | None
    created_at: datetime
    updated_at: datetime


# ── Helpers ──────────────────────────────────────────────────────────────────

def _order_to_response(order: VideoOrder) -> OrderResponse:
    return OrderResponse(
        id=order.id,
        book_title=order.book_title,
        book_description=order.book_description,
        video_length_seconds=order.video_length_seconds,
        social_pack=order.social_pack,
        price_cents=order.price_cents,
        price_display=f"${order.price_cents / 100:.2f}",
        status=order.status,
        video_url_master=order.video_url_master,
        video_url_vertical=order.video_url_vertical,
        video_url_square=order.video_url_square,
        video_url_horizontal=order.video_url_horizontal,
        error_message=order.error_message,
        created_at=order.created_at,
        updated_at=order.updated_at,
    )


async def _run_generation(order_id: str):
    """Background task: generate the video via Higgsfield, then update the order."""
    from app.database import AsyncSessionLocal
    async with AsyncSessionLocal() as db:
        try:
            result = await db.execute(select(VideoOrder).where(VideoOrder.id == order_id))
            order = result.scalar_one_or_none()
            if not order:
                return

            order.status = "processing"
            order.updated_at = datetime.utcnow()
            await db.commit()

            # Upload cover if present
            asset_id = None
            if order.cover_image_path and os.path.exists(order.cover_image_path):
                try:
                    fname = os.path.basename(order.cover_image_path)
                    asset_id = await hf.upload_image(order.cover_image_path, fname)
                    order.higgsfield_asset_id = asset_id
                    await db.commit()
                except Exception as e:
                    logger.warning(f"Cover upload failed for order {order_id}: {e}")

            # Build prompt and submit generation
            prompt = hf.build_trailer_prompt(
                order.book_title,
                order.book_description,
                order.video_length_seconds,
            )
            gen_id = await hf.generate_video(prompt, order.video_length_seconds, asset_id)
            order.higgsfield_generation_id = gen_id
            await db.commit()

            # Poll for completion (max 10 minutes)
            for _ in range(120):
                await asyncio.sleep(5)
                status_data = await hf.get_generation_status(gen_id)
                if status_data["status"] == "completed":
                    order.video_url_master = status_data["video_url"]
                    order.status = "completed"
                    order.updated_at = datetime.utcnow()
                    await db.commit()
                    logger.info(f"Order {order_id} generation completed.")
                    return
                elif status_data["status"] == "failed":
                    raise Exception(status_data.get("error") or "Generation failed")

            raise Exception("Generation timed out after 10 minutes")

        except Exception as e:
            logger.error(f"Generation failed for order {order_id}: {e}")
            try:
                result = await db.execute(select(VideoOrder).where(VideoOrder.id == order_id))
                order = result.scalar_one_or_none()
                if order:
                    order.status = "failed"
                    order.error_message = str(e)
                    order.updated_at = datetime.utcnow()
                    await db.commit()
            except Exception:
                pass


# ── Routes ───────────────────────────────────────────────────────────────────

@router.get("/pricing", response_model=PricingResponse)
async def get_pricing():
    """Return current pricing tiers — no auth required."""
    tiers = [
        PricingTier(
            length_seconds=15,
            price_cents=3000,
            price_display="$30",
            label="Quick Teaser",
            description="A punchy 15-second teaser — perfect for social ads and email headers.",
        ),
        PricingTier(
            length_seconds=45,
            price_cents=9000,
            price_display="$90",
            label="Book Trailer",
            description="The full 45-second trailer with title reveal, mood, and call to action.",
        ),
        PricingTier(
            length_seconds=90,
            price_cents=18000,
            price_display="$180",
            label="Full Feature",
            description="90 seconds of cinematic storytelling — ideal for launch campaigns and author sites.",
        ),
    ]
    return PricingResponse(
        tiers=tiers,
        social_pack_cents=800,
        social_pack_display="$8",
        social_pack_description=(
            "Get your video in all 4 formats: vertical (TikTok/Reels), "
            "square (Instagram/Facebook), and horizontal (YouTube/X). "
            "Post anywhere with one order."
        ),
    )


@router.post("/orders", response_model=OrderResponse)
async def create_order(
    background_tasks: BackgroundTasks,
    book_title: str = Form(...),
    book_description: str = Form(""),
    video_length_seconds: int = Form(...),
    social_pack: bool = Form(False),
    cover_image: UploadFile | None = File(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a video trailer order and kick off generation."""
    if video_length_seconds not in hf.VALID_LENGTHS:
        raise HTTPException(status_code=400, detail=f"video_length_seconds must be one of {hf.VALID_LENGTHS}")

    price_cents = hf.calculate_price(video_length_seconds, social_pack)

    # Save cover image if provided
    cover_path = None
    if cover_image and cover_image.filename:
        ext = os.path.splitext(cover_image.filename)[1] or ".jpg"
        fname = f"{uuid.uuid4()}{ext}"
        cover_path = os.path.join(UPLOAD_DIR, fname)
        content = await cover_image.read()
        with open(cover_path, "wb") as f:
            f.write(content)

    order = VideoOrder(
        user_id=current_user.id,
        book_title=book_title.strip(),
        book_description=book_description.strip() or None,
        cover_image_path=cover_path,
        video_length_seconds=video_length_seconds,
        social_pack=social_pack,
        price_cents=price_cents,
        status="paid",  # payment integration point — treat as paid for now
    )
    db.add(order)
    await db.commit()
    await db.refresh(order)

    # Kick off generation in the background
    background_tasks.add_task(_run_generation, order.id)

    return _order_to_response(order)


@router.get("/orders", response_model=List[OrderResponse])
async def list_orders(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List all video orders for the current user."""
    result = await db.execute(
        select(VideoOrder)
        .where(VideoOrder.user_id == current_user.id)
        .order_by(VideoOrder.created_at.desc())
    )
    orders = result.scalars().all()
    return [_order_to_response(o) for o in orders]


@router.get("/orders/{order_id}", response_model=OrderResponse)
async def get_order(
    order_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get a single order by ID."""
    result = await db.execute(
        select(VideoOrder).where(
            VideoOrder.id == order_id,
            VideoOrder.user_id == current_user.id,
        )
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return _order_to_response(order)


@router.get("/balance")
async def check_balance(current_user: User = Depends(get_current_user)):
    """Check Higgsfield credit balance — admin visibility."""
    try:
        balance = await hf.get_balance()
        return balance
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Could not fetch balance: {e}")
