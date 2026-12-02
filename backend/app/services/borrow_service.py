# [Fayl maqsadi: Ijara va bron biznes mantiq qatlami (Service)]
from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.config import settings
from backend.app.core.exceptions import BadRequestError, ForbiddenError, NotFoundError
from backend.app.models.borrow import BorrowStatus, ReservationStatus
from backend.app.models.user import User
from backend.app.repositories.user_repo import user_repo
from backend.app.repositories.book_repo import book_repo
from backend.app.repositories.borrow_repo import borrow_repo
from backend.app.schemas.borrow import (
    BorrowCreate,
    BorrowListResponse,
    BorrowResponse,
    ExtendRequest,
    ReservationCreate,
    ReservationListResponse,
    ReservationResponse,
    ReturnRequest,
    StatsResponse,
)
from backend.app.schemas.common import MessageResponse
from backend.app.schemas.user import UserResponse, UserUpdate

MAX_ACTIVE_BORROWS = 3


def _user_role(user: User) -> str:
    """Rol har doim matn ko'rinishida (enum yoki str bo'lishi mumkin)."""
    role = user.role
    return role if isinstance(role, str) else role.value


def _is_staff(user: User) -> bool:
    return _user_role(user) in ("admin", "librarian")


def _days_between(start, end) -> int:
    """Ikki vaqt orasidagi kunlar soni (naive/aware aralashuviga chidamli)."""
    start_utc = start if start.tzinfo else start.replace(tzinfo=timezone.utc)
    end_utc = end if end.tzinfo else end.replace(tzinfo=timezone.utc)
    return max((end_utc - start_utc).days, 0)


class BorrowService:
    """Ijara va bron biznes mantiqlarini boshqaruvchi servis qatlami."""

    # ─── BORROW ────────────────────────────────────────────────────────────────

    async def _sync_overdue(self, db: AsyncSession) -> None:
        """Har qanday ro'yxatdan oldin muddati o'tgan ijaralarni belgilash.

        Ilgari bu faqat `get_my_borrows` va `get_overdue_borrows` da chaqirilardi —
        natijada `/borrows/all` va statistikada eskirgan "active" holat ko'rinardi.
        """
        if await borrow_repo.mark_overdue_borrows(db):
            await db.commit()

    async def borrow_book(
        self, db: AsyncSession, user_id: int, borrow_in: BorrowCreate
    ) -> BorrowResponse:
        """Kitobni ijaraga olish."""
        await self._sync_overdue(db)

        book = await book_repo.get_by_id(db, borrow_in.book_id)
        if not book:
            raise NotFoundError(detail="Kitob topilmadi")

        user_reservation = await borrow_repo.get_user_reservation_for_book(
            db, user_id, book.id
        )
        active_reservations = await borrow_repo.get_book_reservations(
            db, book.id, active_only=True
        )
        can_fulfill = (
            user_reservation is not None
            and user_reservation.queue_position == 1
            and user_reservation.status
            in (ReservationStatus.WAITING.value, ReservationStatus.NOTIFIED.value)
        )

        if book.status == "borrowed":
            raise BadRequestError(
                detail="Kitob hozirda band. Faqat bron (navbat) qilishingiz mumkin."
            )

        if book.status == "reserved" and not can_fulfill:
            raise BadRequestError(
                detail="Kitob navbatdagi foydalanuvchi uchun saqlanmoqda."
            )

        if book.status == "available" and active_reservations and not can_fulfill:
            raise BadRequestError(
                detail="Kitob navbatda. Iltimos, navbatingizni kuting."
            )

        if book.status not in ("available", "reserved"):
            raise BadRequestError(detail="Kitob hozirda ijaraga berilmaydi")

        # Bir foydalanuvchi bir kitobni faqat bir marta ijaraga oladi.
        if await borrow_repo.get_active_borrow_by_book(db, book.id):
            raise BadRequestError(detail="Bu kitob hozirda ijarada. Navbatga yozilishingiz mumkin.")

        active_count = await borrow_repo.count_user_active_borrows(db, user_id)
        if active_count >= MAX_ACTIVE_BORROWS:
            raise BadRequestError(
                detail=f"Bir vaqtda maksimal {MAX_ACTIVE_BORROWS} ta kitob olish mumkin."
            )

        # Atomik qulflash: ikki so'rov bir vaqtda bo'sh kitobni olishga urinsa,
        # faqat bittasi muvaffaqiyatli bo'ladi (UPDATE ... WHERE status).
        allowed = (book.status,) if book.status in ("available", "reserved") else ()
        if not await borrow_repo.try_acquire_book(db, book.id, allowed):
            await db.rollback()
            raise BadRequestError(
                detail="Kitob hozirda band yoki navbatda. Iltimos, qaytadan urinib ko'ring."
            )

        # ORM obyekti ham yangi holatni aks ettirsin (commit paytida eski qiymat qayta yozilmasligi uchun)
        book.status = "borrowed"

        borrow = await borrow_repo.create_borrow(
            db, user_id=user_id, book_id=borrow_in.book_id, days=borrow_in.days
        )

        if can_fulfill and user_reservation is not None:
            user_reservation.status = ReservationStatus.COMPLETED.value
            await borrow_repo.shift_queue_positions(
                db, book.id, user_reservation.queue_position
            )

        await db.commit()
        await db.refresh(borrow)

        return BorrowResponse.model_validate(borrow)

    async def return_book(
        self, db: AsyncSession, current_user: User, return_in: ReturnRequest
    ) -> BorrowResponse:
        """Kitobni qaytarish."""
        await self._sync_overdue(db)

        borrow = None
        if return_in.borrow_id:
            borrow = await borrow_repo.get_borrow_by_id(db, return_in.borrow_id)
        elif return_in.book_id:
            borrow = await borrow_repo.get_active_borrow_by_book(db, return_in.book_id)

        if not borrow:
            raise NotFoundError(detail="Ijara yozuvi topilmadi")

        if borrow.status == "returned":
            raise BadRequestError(detail="Ushbu kitob allaqachon qaytarilgan")

        if not _is_staff(current_user) and borrow.user_id != current_user.id:
            raise ForbiddenError(
                detail="Faqat o'zingiz olgan kitobni qaytarishingiz mumkin"
            )

        book = await book_repo.get_by_id(db, borrow.book_id)
        borrow = await borrow_repo.mark_as_returned(db, borrow)

        if book:
            book.status = await self._next_book_status(db, book.id)

        await db.commit()
        await db.refresh(borrow)
        return BorrowResponse.model_validate(borrow)

    async def _next_book_status(self, db: AsyncSession, book_id: int) -> str:
        """Kitob qaytarilgandan keyingi holat: navbat bo'lsa 'reserved', aks holda 'available'."""
        active_reservations = await borrow_repo.get_book_reservations(
            db, book_id, active_only=True
        )
        notified = [
            r for r in active_reservations
            if r.status == ReservationStatus.NOTIFIED.value
        ]
        waiting = [
            r for r in active_reservations
            if r.status == ReservationStatus.WAITING.value
        ]
        if notified:
            return "reserved"
        if waiting:
            first_in_queue = min(waiting, key=lambda r: r.queue_position)
            first_in_queue.status = ReservationStatus.NOTIFIED.value
            return "reserved"
        return "available"

    async def get_my_borrows(
        self, db: AsyncSession, user_id: int
    ) -> BorrowListResponse:
        """Joriy foydalanuvchining barcha ijaralari."""
        await self._sync_overdue(db)
        borrows = await borrow_repo.get_user_borrows(db, user_id)
        return BorrowListResponse(
            items=[BorrowResponse.model_validate(b) for b in borrows],
            total=len(borrows),
        )

    async def get_overdue_borrows(self, db: AsyncSession) -> BorrowListResponse:
        """Muddati o'tgan ijaralar (Admin/Librarian uchun)."""
        await self._sync_overdue(db)
        borrows = await borrow_repo.get_overdue_borrows(db)
        return BorrowListResponse(
            items=[BorrowResponse.model_validate(b) for b in borrows],
            total=len(borrows),
        )

    async def get_all_borrows(
        self, db: AsyncSession, skip: int = 0, limit: int = 20
    ) -> BorrowListResponse:
        """Barcha ijaralar ro'yxati (Admin/Librarian uchun)."""
        await self._sync_overdue(db)
        borrows, total = await borrow_repo.get_all_borrows(db, skip, limit)
        return BorrowListResponse(
            items=[BorrowResponse.model_validate(b) for b in borrows],
            total=total,
        )

    async def extend_loan(
        self, db: AsyncSession, current_user: User, extend_in: ExtendRequest
    ) -> BorrowResponse:
        """Ijara muddatini uzaytirish (cheklangan miqdorda)."""
        await self._sync_overdue(db)

        borrow = None
        if extend_in.borrow_id:
            borrow = await borrow_repo.get_borrow_by_id(db, extend_in.borrow_id)
        elif extend_in.book_id:
            borrow = await borrow_repo.get_active_borrow_by_book(db, extend_in.book_id)

        if not borrow:
            raise NotFoundError(detail="Ijara yozuvi topilmadi")
        if borrow.status == BorrowStatus.RETURNED.value:
            raise BadRequestError(detail="Qaytarilgan ijarani uzaytirib bo'lmaydi")

        staff = _is_staff(current_user)
        if not staff and borrow.user_id != current_user.id:
            raise ForbiddenError(
                detail="Faqat o'zingiz olgan kitobning muddatini uzaytira olasiz"
            )

        # Muddatni cheksiz uzaytirishning oldini olish: urinishlar soni cheklangan.
        max_extensions = settings.MAX_LOAN_EXTENSIONS
        used = borrow.extension_count or 0
        if not staff:
            if used >= max_extensions:
                raise BadRequestError(
                    detail=(
                        f"Ijarani faqat {max_extensions} marta uzaytirish mumkin. "
                        "Qo'shimcha muddat uchun kutubxonachiga murojaat qiling."
                    )
                )
            if borrow.status == BorrowStatus.OVERDUE.value:
                raise BadRequestError(
                    detail="Muddati o'tgan ijarani o'zingiz uzaytira olmaysiz. "
                    "Kitobni qaytaring yoki kutubxonachiga murojaat qiling."
                )
            current_span = _days_between(borrow.borrow_date, borrow.due_date)
            if current_span + extend_in.days > settings.MAX_EXTENSION_TOTAL_DAYS:
                raise BadRequestError(
                    detail=(
                        f"Umumiy ijara muddati {settings.MAX_EXTENSION_TOTAL_DAYS} kundan "
                        "oshmasligi kerak."
                    )
                )

        # Navbat bor bo'lsa, muddat uzaytirish boshqalarning huquqini buzadi
        if await borrow_repo.count_active_reservations(db, borrow.book_id):
            raise BadRequestError(
                detail="Kitob navbatda, muddatni uzaytirib bo'lmaydi"
            )

        try:
            borrow = await borrow_repo.extend_due_date(
                db, borrow, extend_in.days, allow_overdue=staff
            )
        except ValueError as exc:
            raise BadRequestError(detail=str(exc))
        await db.commit()
        return BorrowResponse.model_validate(borrow)

    # ─── RESERVATION ───────────────────────────────────────────────────────────

    async def reserve_book(
        self, db: AsyncSession, user_id: int, reserve_in: ReservationCreate
    ) -> ReservationResponse:
        """Kitobga navbatga yozilish."""
        book = await book_repo.get_by_id(db, reserve_in.book_id)
        if not book:
            raise NotFoundError(detail="Kitob topilmadi")

        if book.status == "available":
            raise BadRequestError(
                detail="Kitob hozirda bo'sh, uni to'g'ridan-to'g'ri ijaraga olishingiz mumkin."
            )

        active_borrow = await borrow_repo.get_active_borrow_by_book(db, book.id)
        if active_borrow and active_borrow.user_id == user_id:
            raise BadRequestError(detail="Siz bu kitobni allaqachon ijaraga olgansiz.")

        existing = await borrow_repo.get_user_reservation_for_book(
            db, user_id, reserve_in.book_id
        )
        if existing:
            raise BadRequestError(
                detail="Siz allaqachon ushbu kitob uchun navbatga yozilgansiz."
            )

        max_queue = settings.MAX_ACTIVE_RESERVATIONS_PER_BOOK
        active_reservations = await borrow_repo.get_book_reservations(
            db, reserve_in.book_id, active_only=True
        )
        if len(active_reservations) >= max_queue:
            raise BadRequestError(
                detail=f"Ushbu kitob uchun navbat to'lgan (maksimal {max_queue} kishi)."
            )

        # Navbatdagi joyni atomik tarzda hisoblash: bir vaqtda kelgan ikki so'rov
        # bir xil queue_position olmasligi uchun kitob qatorini qulflaymiz.
        # (SQLite'da `FOR UPDATE` yo'q — u yerda yozuv tranzaksiyasi seriyalanadi.)
        locked_book = await book_repo.get_for_update(db, reserve_in.book_id)
        if locked_book is not None:
            active_reservations = await borrow_repo.get_book_reservations(
                db, reserve_in.book_id, active_only=True
            )
            if len(active_reservations) >= max_queue:
                raise BadRequestError(
                    detail=f"Ushbu kitob uchun navbat to'lgan (maksimal {max_queue} kishi)."
                )

        queue_position = max(
            (reservation.queue_position for reservation in active_reservations),
            default=0,
        ) + 1
        reservation = await borrow_repo.create_reservation(
            db, user_id=user_id, book_id=reserve_in.book_id, queue_position=queue_position
        )
        await db.commit()
        await db.refresh(reservation)
        return ReservationResponse.model_validate(reservation)

    async def cancel_reservation(
        self, db: AsyncSession, current_user: User, reservation_id: int
    ) -> MessageResponse:
        """Bronni bekor qilish."""
        reservation = await borrow_repo.get_reservation_by_id(db, reservation_id)
        if not reservation:
            raise NotFoundError(detail="Bron topilmadi")

        if reservation.status in (
            ReservationStatus.CANCELLED.value,
            ReservationStatus.COMPLETED.value,
        ):
            raise BadRequestError(detail="Bu bron allaqachon yakunlangan")

        if not _is_staff(current_user) and reservation.user_id != current_user.id:
            raise ForbiddenError(
                detail="Faqat o'zingizning broningizni bekor qilishingiz mumkin"
            )

        cancelled_position = reservation.queue_position
        was_notified = reservation.status == ReservationStatus.NOTIFIED.value
        book_id = reservation.book_id

        await borrow_repo.cancel_reservation(db, reservation)
        await borrow_repo.shift_queue_positions(db, book_id, cancelled_position)

        updated_reservations = await borrow_repo.get_book_reservations(
            db, book_id, active_only=True
        )
        book = await book_repo.get_by_id(db, book_id)

        if not updated_reservations:
            if book and book.status == "reserved":
                book.status = "available"
        elif was_notified:
            waiting = [
                r for r in updated_reservations
                if r.status == ReservationStatus.WAITING.value
            ]
            if waiting:
                first_in_queue = min(waiting, key=lambda r: r.queue_position)
                first_in_queue.status = ReservationStatus.NOTIFIED.value

        await db.commit()
        return MessageResponse(message="Bron muvaffaqiyatli bekor qilindi")

    async def get_my_reservations(
        self, db: AsyncSession, user_id: int
    ) -> ReservationListResponse:
        """Joriy foydalanuvchining barcha bronlari."""
        reservations = await borrow_repo.get_user_reservations(db, user_id)
        return ReservationListResponse(
            items=[ReservationResponse.model_validate(r) for r in reservations],
            total=len(reservations),
        )

    async def get_all_reservations(
        self, db: AsyncSession, skip: int = 0, limit: int = 20
    ) -> ReservationListResponse:
        """Barcha bronlar ro'yxati (Admin/Librarian uchun)."""
        reservations, total = await borrow_repo.get_all_reservations(db, skip, limit)
        return ReservationListResponse(
            items=[ReservationResponse.model_validate(r) for r in reservations],
            total=total,
        )

    # ─── ADMIN ──────────────────────────────────────────────────────────────────

    async def get_all_users(
        self,
        db: AsyncSession,
        skip: int = 0,
        limit: int = 20,
        q: str | None = None,
    ) -> tuple[list[UserResponse], int]:
        """Barcha foydalanuvchilar ro'yxati (Admin/Librarian uchun)."""
        users, total = await user_repo.get_all(db, skip, limit, q)
        return [UserResponse.model_validate(u) for u in users], total

    async def update_user(
        self,
        db: AsyncSession,
        user_id: int,
        user_in: UserUpdate,
        current_admin: User,
    ) -> UserResponse:
        """Foydalanuvchini tahrirlash (faqat admin)."""
        user = await user_repo.get_by_id(db, user_id)
        if user is None:
            raise NotFoundError(detail="Foydalanuvchi topilmadi")

        values = user_in.model_dump(exclude_unset=True)

        # Admin o'zini faolsizlantirib yoki rolini pasaytirib, tizimni boshqaruvsiz
        # qoldirmasligi kerak.
        if user.id == current_admin.id:
            if values.get("is_active") is False:
                raise BadRequestError(detail="O'z akkauntingizni faolsizlantira olmaysiz")
            if "role" in values and _user_role(current_admin) != values["role"]:
                raise BadRequestError(detail="O'z rolingizni o'zgartira olmaysiz")

        if "password" in values and values["password"]:
            from backend.app.core.security import PasswordTooLongError, hash_password

            try:
                values["hashed_password"] = hash_password(values.pop("password"))
            except PasswordTooLongError as exc:
                raise BadRequestError(detail=str(exc))
        else:
            values.pop("password", None)

        if "email" in values and values["email"]:
            values["email"] = values["email"].strip()
        if "username" in values and values["username"]:
            values["username"] = values["username"].strip()

        updated = await user_repo.update(db, user, values)
        return UserResponse.model_validate(updated)

    async def get_stats(self, db: AsyncSession) -> StatsResponse:
        """Baza darajasidagi statistika (Admin/Librarian uchun)."""
        await self._sync_overdue(db)
        return StatsResponse(**await borrow_repo.get_stats(db))


borrow_service = BorrowService()
