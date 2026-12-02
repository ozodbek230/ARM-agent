# [Fayl maqsadi: Kiosk ijaraga olish so'rovlari uchun Data Access Layer (Repository)]
from datetime import datetime, timezone

from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models.book_request import BookRequest, BookRequestStatus


class BookRequestRepository:
    """`book_requests` jadvali bilan ishlash."""

    async def get_by_id(self, db: AsyncSession, request_id: int) -> BookRequest | None:
        result = await db.execute(
            select(BookRequest).where(BookRequest.id == request_id)
        )
        return result.scalar_one_or_none()

    async def get_pending_for_book(
        self, db: AsyncSession, book_id: int
    ) -> BookRequest | None:
        """Kitob uchun hali ko'rilmagan so'rov (takroriy so'rovlarni oldini olish uchun)."""
        result = await db.execute(
            select(BookRequest).where(
                and_(
                    BookRequest.book_id == book_id,
                    BookRequest.status == BookRequestStatus.PENDING.value,
                )
            )
        )
        return result.scalar_one_or_none()

    async def create(
        self, db: AsyncSession, book_id: int, note: str | None, user_id: int | None
    ) -> BookRequest:
        request = BookRequest(book_id=book_id, note=note, user_id=user_id)
        db.add(request)
        await db.flush()
        await db.refresh(request)
        return request

    async def get_all(
        self,
        db: AsyncSession,
        skip: int = 0,
        limit: int = 20,
        status: str | None = None,
    ) -> tuple[list[BookRequest], int]:
        conditions = []
        if status:
            conditions.append(BookRequest.status == status)

        count_stmt = select(func.count()).select_from(BookRequest)
        if conditions:
            count_stmt = count_stmt.where(*conditions)
        total = (await db.execute(count_stmt)).scalar() or 0

        stmt = select(BookRequest)
        if conditions:
            stmt = stmt.where(*conditions)
        stmt = (
            stmt.order_by(BookRequest.created_at.desc()).offset(skip).limit(limit)
        )
        result = await db.execute(stmt)
        return list(result.scalars().all()), total

    async def set_status(
        self, db: AsyncSession, request: BookRequest, new_status: str
    ) -> BookRequest:
        request.status = new_status
        request.handled_at = datetime.now(timezone.utc)
        await db.flush()
        await db.refresh(request)
        return request

    async def count_open(self, db: AsyncSession) -> int:
        """Ko'rilmagan so'rovlar soni (statistika uchun)."""
        result = await db.execute(
            select(func.count())
            .select_from(BookRequest)
            .where(BookRequest.status == BookRequestStatus.PENDING.value)
        )
        return result.scalar() or 0


book_request_repo = BookRequestRepository()
