# [Fayl maqsadi: Kiosk orqali yuborilgan "ijaraga olish so'rovi" SQLAlchemy modeli]
from datetime import datetime, timezone
from enum import Enum as PyEnum

from sqlalchemy import ForeignKey, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.app.db.base import Base
from backend.app.db.types import UTCDateTime


class BookRequestStatus(str, PyEnum):
    PENDING = "pending"
    FULFILLED = "fulfilled"
    CANCELLED = "cancelled"


class BookRequest(Base):
    """Kiosk (anonim) foydalanuvchi yuborgan ijaraga olish so'rovi.

    Kioskda hisobga kirish yo'q, shuning uchun so'rov foydalanuvchiga emas,
    kitobga bog'lanadi. Kutubxonachi so'rovni ko'rib, kitobni qo'lda beradi
    (`fulfilled`) yoki bekor qiladi (`cancelled`).
    """

    __tablename__ = "book_requests"
    __table_args__ = (
        Index("ix_book_requests_status", "status"),
        Index("ix_book_requests_book_status", "book_id", "status"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    book_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("books.id", ondelete="CASCADE"), nullable=False, index=True
    )
    # So'rovni yuborgan tizim foydalanuvchisi (kioskda anonim — null bo'lishi mumkin).
    user_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    note: Mapped[str | None] = mapped_column(String(255), nullable=True)
    status: Mapped[str] = mapped_column(
        String(20), default=BookRequestStatus.PENDING.value, nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        UTCDateTime(),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    handled_at: Mapped[datetime | None] = mapped_column(UTCDateTime(), nullable=True)

    book = relationship("Book", backref="requests", lazy="selectin")
    user = relationship("User", backref="book_requests", lazy="selectin")
