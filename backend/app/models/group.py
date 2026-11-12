"""
Group — BrantVale reading group / community room
"""
import uuid
from datetime import datetime
from sqlalchemy import Text, Boolean, Integer, JSON
from sqlalchemy.orm import Mapped, mapped_column
from app.database import BaseModel


class Group(BaseModel):
    __tablename__ = "groups"

    id: Mapped[str] = mapped_column(primary_key=True, default=lambda: str(uuid.uuid4()))
    name: Mapped[str]
    slug: Mapped[str] = mapped_column(unique=True, index=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    category: Mapped[str] = mapped_column(default="reading")
    # categories: reading | youth | author | vip | partner | world

    age_range: Mapped[str | None] = mapped_column(nullable=True)   # e.g. "7–9", "All ages"
    meeting_schedule: Mapped[str | None] = mapped_column(nullable=True)  # e.g. "Tuesdays 6pm CT"
    zoom_url: Mapped[str | None] = mapped_column(nullable=True)
    max_members: Mapped[int | None] = mapped_column(Integer, nullable=True)
    member_count: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    tags: Mapped[list | None] = mapped_column(JSON, default=list)

    created_at: Mapped[datetime] = mapped_column(default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(default=datetime.utcnow, onupdate=datetime.utcnow)

    def __repr__(self):
        return f"<Group(id={self.id}, name={self.name})>"


class GroupMember(BaseModel):
    __tablename__ = "group_members"

    id: Mapped[str] = mapped_column(primary_key=True, default=lambda: str(uuid.uuid4()))
    group_id: Mapped[str] = mapped_column(index=True)
    user_id: Mapped[str] = mapped_column(index=True)
    display_name: Mapped[str | None] = mapped_column(nullable=True)
    email: Mapped[str | None] = mapped_column(nullable=True)
    joined_at: Mapped[datetime] = mapped_column(default=datetime.utcnow)
