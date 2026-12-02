# [Fayl maqsadi: Foydalanuvchi (User) SQLAlchemy modeli]
from datetime import datetime, timezone
from enum import Enum as PyEnum
from sqlalchemy import Boolean, String
from sqlalchemy.orm import Mapped, mapped_column
from backend.app.db.base import Base
from backend.app.db.types import UTCDateTime


class UserRole(str, PyEnum):
    ADMIN = "admin"
    USER = "user"
    LIBRARIAN = "librarian"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    username: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    full_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(20), default=UserRole.USER, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        UTCDateTime(),
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )
