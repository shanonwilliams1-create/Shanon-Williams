"""
VideoOrder — book trailer generation order
"""
import uuid
from datetime import datetime
from sqlalchemy import Text, Boolean, Integer, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column
from app.database import BaseModel


class VideoOrder(BaseModel):
    __tablename__ = "video_orders"

    id: Mapped[str] = mapped_column(primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)

    # Book info
    book_title: Mapped[str]
    book_description: Mapped[str | None] = mapped_column(Text, nullable=True)
    cover_image_path: Mapped[str | None] = mapped_column(nullable=True)

    # Order details
    video_length_seconds: Mapped[int]           # 15, 45, or 90
    social_pack: Mapped[bool] = mapped_column(Boolean, default=False)
    price_cents: Mapped[int]                    # total charged in cents

    # Status
    status: Mapped[str] = mapped_column(default="pending")
    # pending → paid → processing → completed | failed

    # Higgsfield generation tracking
    higgsfield_generation_id: Mapped[str | None] = mapped_column(nullable=True)
    higgsfield_asset_id: Mapped[str | None] = mapped_column(nullable=True)

    # Delivered video URLs (master + social pack variants)
    video_url_master: Mapped[str | None] = mapped_column(nullable=True)
    video_url_vertical: Mapped[str | None] = mapped_column(nullable=True)   # 9:16 TikTok/Reels
    video_url_square: Mapped[str | None] = mapped_column(nullable=True)     # 1:1 Instagram/FB
    video_url_horizontal: Mapped[str | None] = mapped_column(nullable=True) # 16:9 FB/YouTube/X

    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(default=datetime.utcnow, onupdate=datetime.utcnow)

    def __repr__(self):
        return f"<VideoOrder(id={self.id}, book={self.book_title}, status={self.status})>"
