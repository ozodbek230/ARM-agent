# [Fayl maqsadi: Ijara va bron uchun Data Access Layer (Repository)]
from datetime import datetime, timedelta, timezone
from sqlalchemy import and_, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models.book import Book
from backend.app.models.borrow import Borrow, BorrowStatus, Reservation, ReservationStatus
from backend.app.models.user import User


def _utcnow() -> datetime:
    """Bazadagi naive UTC qiymatlar bilan solishtirish uchun mintaqasiz UTC vaqt."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _as_utc(value: datetime) -> datetime:
    """Har qanday vaqtni UTC mintaqali (aware) ko'rinishga keltirish.

    `UTCDateTime` turi bazadan aware qiymat qaytaradi, lekin hisob-kitob paytida
    naive qiymat ham tushishi mumkin (masalan, qo'lda yaratilgan obyekt). Shu tufayli
    solishtirishdan oldin barcha vaqtlar bitta ko'rinishga keltiriladi.
    """
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


class BorrowRepository:
    """Ijara va bron ma'lumotlar bazasi amallari (Data Access Layer)."""

    # ─── BORROW ────────────────────────────────────────────────────────────────

    async def get_borrow_by_id(self, db: AsyncSession, borrow_id: int) -> Borrow | None:
        """ID bo'yicha ijara yozuvini olish."""
        result = await db.execute(select(Borrow).where(Borrow.id == borrow_id))
        return result.scalar_one_or_none()

    async def get_active_borrow_by_book(self, db: AsyncSession, book_id: int) -> Borrow | None:
        """Kitob bo'yicha faol (qaytarilmagan) ijara yozuvini olish."""
        result = await db.execute(
            select(Borrow).where(
                and_(
                    Borrow.book_id == book_id,
                    Borrow.returned_date.is_(None),
                    Borrow.status.in_(
                        [BorrowStatus.ACTIVE.value, BorrowStatus.OVERDUE.value]
                    ),
                )
            )
        )
        return result.scalar_one_or_none()

    async def get_user_borrows(
        self, db: AsyncSession, user_id: int, active_only: bool = False
    ) -> list[Borrow]:
        """Foydalanuvchi ijaralarini olish (ixtiyoriy: faqat faollarini)."""
        stmt = select(Borrow).where(Borrow.user_id == user_id)
        if active_only:
            stmt = stmt.where(Borrow.returned_date.is_(None))
        stmt = stmt.order_by(Borrow.borrow_date.desc())
        result = await db.execute(stmt)
        return list(result.scalars().all())

    async def count_user_active_borrows(self, db: AsyncSession, user_id: int) -> int:
        """Foydalanuvchining qaytarilmagan ijaralari sonini hisoblash."""
        result = await db.execute(
            select(func.count())
            .select_from(Borrow)
            .where(
                and_(
                    Borrow.user_id == user_id,
                    Borrow.returned_date.is_(None),
                    Borrow.status.in_(
                        [BorrowStatus.ACTIVE.value, BorrowStatus.OVERDUE.value]
                    ),
                )
            )
        )
        return result.scalar() or 0

    async def try_acquire_book(
        self, db: AsyncSession, book_id: int, allowed_statuses: tuple[str, ...]
    ) -> bool:
        """Kitobni atomik tarzda band qilish (race condition himoyasi).

        Faqat kutilgan holatda bo'lganda 'borrowed' ga o'zgartiradi va True qaytaradi.
        """
        result = await db.execute(
            update(Book)
            .where(Book.id == book_id, Book.status.in_(allowed_statuses))
            .values(status="borrowed")
        )
        return (result.rowcount or 0) == 1

    async def release_book(self, db: AsyncSession, book_id: int, status: str) -> None:
        """Kitob holatini qaytarish/qayta belgilash (qaytarish va bekor qilish uchun)."""
        await db.execute(
            update(Book).where(Book.id == book_id).values(status=status)
        )

    async def count_active_reservations(self, db: AsyncSession, book_id: int) -> int:
        """Kitobdagi faol bronlar soni."""
        result = await db.execute(
            select(func.count())
            .select_from(Reservation)
            .where(
                Reservation.book_id == book_id,
                Reservation.status.in_(
                    [ReservationStatus.WAITING.value, ReservationStatus.NOTIFIED.value]
                ),
            )
        )
        return result.scalar() or 0

    async def extend_due_date(
        self,
        db: AsyncSession,
        borrow: Borrow,
        days: int,
        *,
        allow_overdue: bool = False,
    ) -> Borrow:
        """Ijara muddatini uzaytirish va uzaytirishlar hisobini yuritish.

        `allow_overdue=False` bo'lganda muddati o'tgan ijara uzaytirilmaydi —
        aks holda foydalanuvchi jarimasiz muddatni cheksiz "yangi" holatga qaytaradi.
        """
        due = _as_utc(borrow.due_date)
        if due < datetime.now(timezone.utc) and not allow_overdue:
            raise ValueError("Muddati o'tgan ijarani uzaytirib bo'lmaydi")
        borrow.due_date = due + timedelta(days=days)
        borrow.extension_count = (borrow.extension_count or 0) + 1
        if borrow.status == BorrowStatus.OVERDUE.value:
            borrow.status = BorrowStatus.ACTIVE.value
        await db.flush()
        await db.refresh(borrow)
        return borrow

    async def get_all_borrows(
        self, db: AsyncSession, skip: int = 0, limit: int = 20
    ) -> tuple[list[Borrow], int]:
        """Barcha ijaralar (admin/librarian uchun)."""
        total_res = await db.execute(select(func.count()).select_from(Borrow))
        total = total_res.scalar() or 0
        result = await db.execute(
            select(Borrow)
            .order_by(Borrow.borrow_date.desc())
            .offset(skip)
            .limit(limit)
        )
        return list(result.scalars().all()), total

    async def get_all_reservations(
        self, db: AsyncSession, skip: int = 0, limit: int = 20
    ) -> tuple[list[Reservation], int]:
        """Barcha bronlar (admin/librarian uchun)."""
        total_res = await db.execute(select(func.count()).select_from(Reservation))
        total = total_res.scalar() or 0
        result = await db.execute(
            select(Reservation)
            .order_by(Reservation.reserved_at.desc())
            .offset(skip)
            .limit(limit)
        )
        return list(result.scalars().all()), total

    async def get_stats(self, db: AsyncSession) -> dict[str, int]:
        """Baza darajasidagi statistika."""
        now = _utcnow()

        async def count(model) -> int:
            result = await db.execute(select(func.count()).select_from(model))
            return result.scalar() or 0

        active_borrows_res = await db.execute(
            select(func.count()).select_from(Borrow).where(
                Borrow.returned_date.is_(None),
                Borrow.status.in_(
                    [BorrowStatus.ACTIVE.value, BorrowStatus.OVERDUE.value]
                ),
            )
        )
        overdue_res = await db.execute(
            select(func.count()).select_from(Borrow).where(
                Borrow.returned_date.is_(None),
                Borrow.due_date < now,
            )
        )
        active_reservations_res = await db.execute(
            select(func.count()).select_from(Reservation).where(
                Reservation.status.in_(
                    [ReservationStatus.WAITING.value, ReservationStatus.NOTIFIED.value]
                )
            )
        )
        return {
            "total_users": await count(User),
            "total_books": await count(Book),
            "total_borrows": await count(Borrow),
            "active_borrows": active_borrows_res.scalar() or 0,
            "overdue_borrows": overdue_res.scalar() or 0,
            "total_reservations": await count(Reservation),
            "active_reservations": active_reservations_res.scalar() or 0,
        }

    async def mark_overdue_borrows(self, db: AsyncSession) -> int:
        """Muddati o'tgan faol ijaralarni 'overdue' holatiga o'tkazish."""
        now = _utcnow()
        result = await db.execute(
            update(Borrow)
            .where(
                and_(
                    Borrow.status == BorrowStatus.ACTIVE.value,
                    Borrow.returned_date.is_(None),
                    Borrow.due_date < now,
                )
            )
            .values(status=BorrowStatus.OVERDUE.value)
            # Kuzatilayotgan obyektlarni Python tomonida qayta hisoblamaslik:
            # naive/aware aralashuvi tufayli solishtirishda TypeError chiqmasin.
            .execution_options(synchronize_session=False)
        )
        return result.rowcount or 0

    async def get_overdue_borrows(self, db: AsyncSession) -> list[Borrow]:
        """Muddati o'tgan va hali qaytarilmagan ijaralar ro'yxatini qaytarish."""
        now = _utcnow()
        result = await db.execute(
            select(Borrow).where(
                and_(
                    Borrow.due_date < now,
                    Borrow.returned_date.is_(None),
                )
            )
        )
        return list(result.scalars().all())

    async def create_borrow(
        self, db: AsyncSession, user_id: int, book_id: int, days: int = 14
    ) -> Borrow:
        """Yangi ijara yozuvini bazaga qo'shish."""
        now = datetime.now(timezone.utc)
        db_borrow = Borrow(
            user_id=user_id,
            book_id=book_id,
            borrow_date=now,
            due_date=now + timedelta(days=days),
            status=BorrowStatus.ACTIVE.value,
        )
        db.add(db_borrow)
        await db.flush()
        await db.refresh(db_borrow)
        return db_borrow

    async def mark_as_returned(self, db: AsyncSession, borrow: Borrow) -> Borrow:
        """Ijarani qaytarilgan deb belgilash."""
        borrow.returned_date = datetime.now(timezone.utc)
        borrow.status = BorrowStatus.RETURNED.value
        await db.flush()
        await db.refresh(borrow)
        return borrow

    # ─── RESERVATION ───────────────────────────────────────────────────────────

    async def get_book_reservations(
        self, db: AsyncSession, book_id: int, active_only: bool = True
    ) -> list[Reservation]:
        """Kitob uchun bronlar ro'yxatini olish."""
        stmt = select(Reservation).where(Reservation.book_id == book_id)
        if active_only:
            stmt = stmt.where(
                Reservation.status.in_(
                    [ReservationStatus.WAITING.value, ReservationStatus.NOTIFIED.value]
                )
            )
        stmt = stmt.order_by(Reservation.queue_position.asc())
        result = await db.execute(stmt)
        return list(result.scalars().all())

    async def get_user_reservation_for_book(
        self, db: AsyncSession, user_id: int, book_id: int
    ) -> Reservation | None:
        """Foydalanuvchining muayyan kitob uchun faol bron yozuvini olish."""
        result = await db.execute(
            select(Reservation).where(
                and_(
                    Reservation.user_id == user_id,
                    Reservation.book_id == book_id,
                    Reservation.status.in_(
                        [ReservationStatus.WAITING.value, ReservationStatus.NOTIFIED.value]
                    ),
                )
            )
        )
        return result.scalar_one_or_none()

    async def get_user_reservations(
        self, db: AsyncSession, user_id: int
    ) -> list[Reservation]:
        """Foydalanuvchining barcha bronlari ro'yxatini olish."""
        result = await db.execute(
            select(Reservation)
            .where(Reservation.user_id == user_id)
            .order_by(Reservation.reserved_at.desc())
        )
        return list(result.scalars().all())

    async def get_reservation_by_id(
        self, db: AsyncSession, reservation_id: int
    ) -> Reservation | None:
        """ID bo'yicha bron yozuvini olish."""
        result = await db.execute(
            select(Reservation).where(Reservation.id == reservation_id)
        )
        return result.scalar_one_or_none()

    async def create_reservation(
        self, db: AsyncSession, user_id: int, book_id: int, queue_position: int
    ) -> Reservation:
        """Yangi bron yozuvini bazaga qo'shish."""
        db_reservation = Reservation(
            user_id=user_id,
            book_id=book_id,
            queue_position=queue_position,
            status=ReservationStatus.WAITING.value,
        )
        db.add(db_reservation)
        await db.flush()
        await db.refresh(db_reservation)
        return db_reservation

    async def cancel_reservation(
        self, db: AsyncSession, reservation: Reservation
    ) -> None:
        """Bronni bekor qilish (status = 'cancelled')."""
        reservation.status = ReservationStatus.CANCELLED.value
        await db.flush()

    async def shift_queue_positions(
        self, db: AsyncSession, book_id: int, from_position: int
    ) -> None:
        """from_position dan katta bo'lgan barcha faol bronlar navbat o'rnini 1 ta kamaytirish."""
        await db.execute(
            update(Reservation)
            .where(
                and_(
                    Reservation.book_id == book_id,
                    Reservation.queue_position > from_position,
                    Reservation.status.in_(
                        [ReservationStatus.WAITING.value, ReservationStatus.NOTIFIED.value]
                    ),
                )
            )
            .values(queue_position=Reservation.queue_position - 1)
            .execution_options(synchronize_session=False)
        )


borrow_repo = BorrowRepository()
