# [Fayl maqsadi: Ijara va bron biznes mantiq qatlami (Service)]
from sqlalchemy.ext.asyncio import AsyncSession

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
from backend.app.schemas.user import UserResponse

MAX_ACTIVE_BORROWS = 3


class BorrowService:
    """Ijara va bron biznes mantiqlarini boshqaruvchi servis qatlami."""

    # ─── BORROW ────────────────────────────────────────────────────────────────

    async def borrow_book(
        self, db: AsyncSession, user_id: int, borrow_in: BorrowCreate
    ) -> BorrowResponse:
        """Kitobni ijaraga olish."""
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
        borrow = None
        if return_in.borrow_id:
            borrow = await borrow_repo.get_borrow_by_id(db, return_in.borrow_id)
        elif return_in.book_id:
            borrow = await borrow_repo.get_active_borrow_by_book(db, return_in.book_id)

        if not borrow:
            raise NotFoundError(detail="Ijara yozuvi topilmadi")

        if borrow.status == "returned":
            raise BadRequestError(detail="Ushbu kitob allaqachon qaytarilgan")

        user_role = current_user.role if isinstance(current_user.role, str) else current_user.role.value
        if user_role not in ("admin", "librarian"):
            if borrow.user_id != current_user.id:
                raise ForbiddenError(
                    detail="Faqat o'zingiz olgan kitobni qaytarishingiz mumkin"
                )

        book = await book_repo.get_by_id(db, borrow.book_id)
        borrow = await borrow_repo.mark_as_returned(db, borrow)

        if book:
            active_reservations = await borrow_repo.get_book_reservations(
                db, book.id, active_only=True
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
                book.status = "reserved"
            elif waiting:
                first_in_queue = min(waiting, key=lambda r: r.queue_position)
                first_in_queue.status = ReservationStatus.NOTIFIED.value
                book.status = "reserved"
            else:
                book.status = "available"

        await db.commit()
        await db.refresh(borrow)
        return BorrowResponse.model_validate(borrow)

    async def get_my_borrows(
        self, db: AsyncSession, user_id: int
    ) -> BorrowListResponse:
        """Joriy foydalanuvchining barcha ijaralari."""
        if await borrow_repo.mark_overdue_borrows(db):
            await db.commit()
        borrows = await borrow_repo.get_user_borrows(db, user_id)
        return BorrowListResponse(
            items=[BorrowResponse.model_validate(b) for b in borrows],
            total=len(borrows),
        )

    async def get_overdue_borrows(self, db: AsyncSession) -> BorrowListResponse:
        """Muddati o'tgan ijaralar (Admin/Librarian uchun)."""
        if await borrow_repo.mark_overdue_borrows(db):
            await db.commit()
        borrows = await borrow_repo.get_overdue_borrows(db)
        return BorrowListResponse(
            items=[BorrowResponse.model_validate(b) for b in borrows],
            total=len(borrows),
        )

    async def get_all_borrows(
        self, db: AsyncSession, skip: int = 0, limit: int = 20
    ) -> BorrowListResponse:
        """Barcha ijaralar ro'yxati (Admin/Librarian uchun)."""
        borrows, total = await borrow_repo.get_all_borrows(db, skip, limit)
        return BorrowListResponse(
            items=[BorrowResponse.model_validate(b) for b in borrows],
            total=total,
        )

    async def extend_loan(
        self, db: AsyncSession, current_user: User, extend_in: ExtendRequest
    ) -> BorrowResponse:
        """Ijara muddatini uzaytirish."""
        borrow = None
        if extend_in.borrow_id:
            borrow = await borrow_repo.get_borrow_by_id(db, extend_in.borrow_id)
        elif extend_in.book_id:
            borrow = await borrow_repo.get_active_borrow_by_book(db, extend_in.book_id)

        if not borrow:
            raise NotFoundError(detail="Ijara yozuvi topilmadi")
        if borrow.status == BorrowStatus.RETURNED.value:
            raise BadRequestError(detail="Qaytarilgan ijarani uzaytirib bo'lmaydi")

        user_role = current_user.role if isinstance(current_user.role, str) else current_user.role.value
        if user_role not in ("admin", "librarian"):
            if borrow.user_id != current_user.id:
                raise ForbiddenError(
                    detail="Faqat o'zingiz olgan kitobning muddatini uzaytira olasingiz"
                )

        # Navbat bor bo'lsa, muddat uzaytirish boshqalarning huquqini buzadi
        if await borrow_repo.count_active_reservations(db, borrow.book_id):
            raise BadRequestError(
                detail="Kitob navbatda, muddatni uzaytirib bo'lmaydi"
            )

        borrow = await borrow_repo.extend_due_date(db, borrow, extend_in.days)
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

        active_reservations = await borrow_repo.get_book_reservations(
            db, reserve_in.book_id, active_only=True
        )
        if len(active_reservations) >= 3:
            raise BadRequestError(
                detail="Ushbu kitob uchun navbat to'lgan (maksimal 3 kishi)."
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

        user_role = current_user.role if isinstance(current_user.role, str) else current_user.role.value
        if user_role not in ("admin", "librarian"):
            if reservation.user_id != current_user.id:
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
        self, db: AsyncSession, skip: int = 0, limit: int = 20
    ) -> tuple[list[UserResponse], int]:
        """Barcha foydalanuvchilar ro'yxati (Admin/Librarian uchun)."""
        users, total = await user_repo.get_all(db, skip, limit)
        return [UserResponse.model_validate(u) for u in users], total

    async def get_stats(self, db: AsyncSession) -> StatsResponse:
        """Baza darajasidagi statistika (Admin/Librarian uchun)."""
        return StatsResponse(**await borrow_repo.get_stats(db))


borrow_service = BorrowService()
