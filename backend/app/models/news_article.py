"""
NewsArticle — BrantVale World News post
"""
import uuid
from datetime import datetime
from sqlalchemy import Text, Boolean
from sqlalchemy.orm import Mapped, mapped_column
from app.database import BaseModel


class NewsArticle(BaseModel):
    __tablename__ = "news_articles"

    id: Mapped[str] = mapped_column(primary_key=True, default=lambda: str(uuid.uuid4()))
    title: Mapped[str]
    slug: Mapped[str] = mapped_column(unique=True, index=True)
    body: Mapped[str] = mapped_column(Text)
    summary: Mapped[str | None] = mapped_column(nullable=True)
    author_name: Mapped[str] = mapped_column(default="BrantVale Staff")
    category: Mapped[str] = mapped_column(default="news")
    # categories: news | author | reading | event | announcement

    cover_image_url: Mapped[str | None] = mapped_column(nullable=True)
    is_published: Mapped[bool] = mapped_column(Boolean, default=False)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False)
    published_at: Mapped[datetime | None] = mapped_column(nullable=True)

    created_at: Mapped[datetime] = mapped_column(default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(default=datetime.utcnow, onupdate=datetime.utcnow)

    def __repr__(self):
        return f"<NewsArticle(id={self.id}, title={self.title})>"
