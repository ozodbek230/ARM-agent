# [Fayl maqsadi: Ijara (Borrow) va Bron (Reservation) SQLAlchemy modellari]
from datetime import datetime, timezone
from enum import Enum as PyEnum
from sqlalchemy import ForeignKey, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.app.db.base import Base
from backend.app.db.types import UTCDateTime


class BorrowStatus(str, PyEnum):
    ACTIVE = "active"
    RETURNED = "returned"
    OVERDUE = "overdue"


class ReservationStatus(str, PyEnum):
    WAITING = "waiting"
    NOTIFIED = "notified"
    CANCELLED = "cancelled"
    COMPLETED = "completed"


class Borrow(Base):
    __tablename__ = "borrows"
    __table_args__ = (
        Index("ix_borrows_status", "status"),
        Index("ix_borrows_due_date", "due_date"),
        Index("ix_borrows_book_status", "book_id", "status"),
        Index("ix_borrows_user_status", "user_id", "status"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    book_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("books.id", ondelete="CASCADE"), nullable=False, index=True
    )
    borrow_date: Mapped[datetime] = mapped_column(
        UTCDateTime(),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    due_date: Mapped[datetime] = mapped_column(
        UTCDateTime(),
        nullable=False,
    )
    returned_date: Mapped[datetime | None] = mapped_column(
        UTCDateTime(),
        nullable=True,
    )
    status: Mapped[str] = mapped_column(
        String(20),
        default=BorrowStatus.ACTIVE.value,
        nullable=False,
    )
    # Necha marta uzaytirilgani (cheksiz uzaytirishning oldini olish uchun).
    extension_count: Mapped[int] = mapped_column(
        Integer,
        default=0,
        server_default="0",
        nullable=False,
    )

    # Aloqalar (Relationships)
    user = relationship("User", backref="borrows", lazy="selectin")
    book = relationship("Book", backref="borrows", lazy="selectin")


class Reservation(Base):
    __tablename__ = "reservations"
    __table_args__ = (
        Index("ix_reservations_status", "status"),
        Index("ix_reservations_book_status", "book_id", "status"),
        Index("ix_reservations_user_status", "user_id", "status"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    book_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("books.id", ondelete="CASCADE"), nullable=False, index=True
    )
    reserved_at: Mapped[datetime] = mapped_column(
        UTCDateTime(),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    queue_position: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    status: Mapped[str] = mapped_column(
        String(20),
        default=ReservationStatus.WAITING.value,
        nullable=False,
    )

    user = relationship("User", backref="reservations", lazy="selectin")
    book = relationship("Book", backref="reservations", lazy="selectin")
