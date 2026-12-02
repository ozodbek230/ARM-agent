# [Fayl maqsadi: Kiosk ijaraga olish so'rovlari biznes mantiqi (Service)]
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.exceptions import BadRequestError, NotFoundError
from backend.app.models.book_request import BookRequestStatus
from backend.app.repositories.book_repo import book_repo
from backend.app.repositories.book_request_repo import book_request_repo
from backend.app.schemas.book_request import (
    BookRequestCreate,
    BookRequestListResponse,
    BookRequestResponse,
    BookRequestUpdate,
)


class BookRequestService:
    """Kiosk so'rovlarini qabul qilish va kutubxonachi tomonidan yopish."""

    async def create(
        self, db: AsyncSession, payload: BookRequestCreate, user_id: int | None = None
    ) -> BookRequestResponse:
        """Kioskdan ijaraga olish so'rovini qabul qilish."""
        book = await book_repo.get_by_id(db, payload.book_id)
        if book is None:
            raise NotFoundError(detail="Kitob topilmadi")

        if book.status == "borrowed":
            raise BadRequestError(
                detail="Kitob hozirda ijarada. Kutubxonachiga navbat uchun murojaat qiling."
            )

        existing = await book_request_repo.get_pending_for_book(db, book.id)
        if existing is not None:
            # Takroriy bosish (sensorli ekranda tez-tez uchraydi) — yangi yozuv yaratmaymiz.
            raise BadRequestError(
                detail="Bu kitob uchun so'rov allaqachon qabul qilingan. Kutubxonachini kuting."
            )

        note = payload.note.strip() if payload.note else None
        request = await book_request_repo.create(db, book.id, note, user_id)
        await db.commit()
        await db.refresh(request)
        return BookRequestResponse.model_validate(request)

    async def list_requests(
        self, db: AsyncSession, skip: int = 0, limit: int = 20, status: str | None = None
    ) -> BookRequestListResponse:
        """Barcha so'rovlar (kutubxonachi paneli uchun)."""
        items, total = await book_request_repo.get_all(db, skip, limit, status)
        return BookRequestListResponse(
            items=[BookRequestResponse.model_validate(item) for item in items],
            total=total,
            skip=skip,
            limit=limit,
        )

    async def update_status(
        self, db: AsyncSession, request_id: int, payload: BookRequestUpdate
    ) -> BookRequestResponse:
        """So'rov holatini yangilash (bajarildi / bekor qilindi)."""
        request = await book_request_repo.get_by_id(db, request_id)
        if request is None:
            raise NotFoundError(detail="So'rov topilmadi")

        if request.status != BookRequestStatus.PENDING.value:
            raise BadRequestError(detail="Bu so'rov allaqachon yopilgan")

        request = await book_request_repo.set_status(db, request, payload.status)
        await db.commit()
        await db.refresh(request)
        return BookRequestResponse.model_validate(request)

    async def count_pending(self, db: AsyncSession) -> int:
        return await book_request_repo.count_open(db)


book_request_service = BookRequestService()
