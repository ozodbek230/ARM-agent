# [Fayl maqsadi: Kitoblar biznes mantiqi qatlami (Service)]
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.exceptions import BadRequestError, ConflictError, NotFoundError
from backend.app.models.book import Book
from backend.app.repositories.book_repo import BookRepository, book_repo
from backend.app.repositories.borrow_repo import borrow_repo
from backend.app.schemas.book import (
    BookCreate,
    BookFilterParams,
    BookListResponse,
    BookSearchResultResponse,
    BookUpdate,
)


class BookService:
    """Kitoblar domeni biznes mantiqi xizmati."""

    def __init__(self, repository: BookRepository | None = None) -> None:
        self.repo = repository or book_repo

    async def get_book_by_id(self, db: AsyncSession, book_id: int) -> Book:
        """ID bo'yicha kitobni olish, topilmasa NotFoundError tashlash."""
        book = await self.repo.get_by_id(db, book_id)
        if book is None:
            raise NotFoundError(detail="Kitob topilmadi")
        return book

    async def get_books(
        self, db: AsyncSession, skip: int = 0, limit: int = 20
    ) -> BookListResponse:
        """Kitoblar ro'yxatini pagination bilan olish."""
        items, total = await self.repo.get_all(db, skip=skip, limit=limit)
        return BookListResponse(items=items, total=total, skip=skip, limit=limit)

    async def create_book(self, db: AsyncSession, book_in: BookCreate) -> Book:
        """Yangi kitob yaratish."""
        return await self.repo.create(db, book_in)

    async def update_book(
        self, db: AsyncSession, book_id: int, book_in: BookUpdate
    ) -> Book:
        """Mavjud kitob ma'lumotlarini yangilash."""
        book = await self.get_book_by_id(db, book_id)
        update_data = book_in.model_dump(exclude_unset=True)

        # Holatni qo'lda o'zgartirish faol ijara/navbat bilan ziddiyatga tushmasligi kerak.
        # Aks holda admin "available" qo'yib, aslida ijaradagi kitobni yana ijaraga beradi.
        if "status" in update_data and update_data["status"] != book.status:
            await self._validate_status_change(db, book, update_data["status"])

        return await self.repo.update(db, book, update_data)

    async def _validate_status_change(
        self, db: AsyncSession, book: Book, new_status: str
    ) -> None:
        """Kitob holatini qo'lda o'zgartirishning izchilligini tekshirish."""
        has_active_borrow = await borrow_repo.get_active_borrow_by_book(db, book.id)
        active_reservations = await borrow_repo.count_active_reservations(db, book.id)

        if has_active_borrow and new_status != "borrowed":
            raise BadRequestError(
                detail=(
                    "Kitob hozirda ijarada. Holatni o'zgartirishdan oldin ijarani "
                    "qaytarilgan deb belgilang."
                )
            )

        if not has_active_borrow and new_status == "borrowed":
            raise BadRequestError(
                detail=(
                    "Kitobni 'borrowed' holatiga faqat ijara oqimi orqali o'tkazish mumkin. "
                    "Buning uchun /borrows endpointidan foydalaning."
                )
            )

        if new_status == "available" and active_reservations:
            raise ConflictError(
                detail=(
                    "Kitob uchun faol navbat mavjud — holatni 'available' qilib bo'lmaydi. "
                    "Avval navbatni bekor qiling."
                )
            )

    async def delete_book(self, db: AsyncSession, book_id: int) -> None:
        """Kitobni o'chirish (faol ijara yoki navbat bo'lmasa)."""
        book = await self.get_book_by_id(db, book_id)
        if await self.repo.has_active_loans(db, book_id):
            raise ConflictError(
                detail="Kitob hozirda ijarada yoki navbatda. Avval ijarani yakunlang."
            )
        await self.repo.delete(db, book)

    async def search_books(
        self, db: AsyncSession, filters: BookFilterParams
    ) -> BookSearchResultResponse:
        """Kitoblarni qidirish va natijalarni AI tavsiyalari bilan boyitish."""
        items, total = await self.repo.search_and_filter(db, filters)
        ask_ai = False
        suggestions = []

        # Agar qidiruv bo'yicha hech narsa topilmasa va qidiruv so'rovi bo'lsa:
        if total == 0 and (filters.query or filters.genre or filters.author):
            ask_ai = True
            all_genres = await self.repo.get_all_genres(db)
            suggestions = [f"Mavjud janr: {g}" for g in all_genres[:4]]

        return BookSearchResultResponse(
            items=items,
            total=total,
            skip=filters.skip,
            limit=filters.limit,
            ask_ai=ask_ai,
            suggestions=suggestions,
        )

    async def get_genres(self, db: AsyncSession) -> list[str]:
        """Mavjud barcha janrlarni olish."""
        return await self.repo.get_all_genres(db)


book_service = BookService()
