# [Fayl maqsadi: Kitoblar uchun Data Access Layer (Repository)]
import re
from typing import Any
from sqlalchemy import and_, func, or_, select, exists
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models.book import Book
from backend.app.models.borrow import Borrow, BorrowStatus, Reservation, ReservationStatus
from backend.app.schemas.book import BookCreate, BookFilterParams, BookUpdate

# O'zbekcha apostrof variantlari: ‘ (U+2018), ’ (U+2019), ʻ (U+02BB), ʼ (U+02BC), ` (U+0060)
APOSTROPHE_VARIANTS = ("\u2018", "\u2019", "\u02bb", "\u02bc", "\u0060")


def normalize_search_text(value: str) -> str:
    """O'zbekcha apostroflar va boshqa tinish belgilarini standartlashtirish."""
    normalized = value.strip().lower()
    for variant in APOSTROPHE_VARIANTS:
        normalized = normalized.replace(variant, "'")
    return re.sub(r"\s+", " ", normalized)


def _sql_normalized(column):
    """Ustun qiymatini SQL tomonida ham normallashtirish.

    Faqat qidiruv so'rovi normallashtirilsa, bazadagi "Gʻafur" kabi yozuvlar oddiy
    apostrof bilan topilmaydi. Shuning uchun bazadagi qiymat ham bir xil ko'rinishga
    keltiriladi: lower(replace(replace(... (column)))).
    """
    expr = func.lower(column)
    for variant in APOSTROPHE_VARIANTS:
        expr = func.replace(expr, variant, "'")
    return expr


class BookRepository:
    """Kitoblar ma'lumotlar bazasi amallari (Data Access Layer)."""

    async def get_by_id(self, db: AsyncSession, book_id: int) -> Book | None:
        """ID bo'yicha bitta kitobni olish."""
        result = await db.execute(select(Book).where(Book.id == book_id))
        return result.scalar_one_or_none()

    async def get_for_update(self, db: AsyncSession, book_id: int) -> Book | None:
        """Kitob qatorini tranzaksiya davomida qulflash (PostgreSQL/MySQL).

        SQLite `SELECT ... FOR UPDATE` ni qo'llamaydi — u yerda yozuv tranzaksiyasi
        butun bazani seriyalaydi, shuning uchun qulf avtomatik ta'minlanadi.
        """
        stmt = select(Book).where(Book.id == book_id)
        bind = getattr(db, "bind", None)
        dialect_name = bind.dialect.name if bind is not None else "sqlite"
        if dialect_name != "sqlite":
            stmt = stmt.with_for_update()
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_all(
        self, db: AsyncSession, skip: int = 0, limit: int = 20
    ) -> tuple[list[Book], int]:
        """Barcha kitoblar ro'yxatini pagination va jami soni bilan qaytarish."""
        count_result = await db.execute(select(func.count()).select_from(Book))
        total = count_result.scalar() or 0

        stmt = select(Book).order_by(Book.id.asc()).offset(skip).limit(limit)
        items_result = await db.execute(stmt)
        books = list(items_result.scalars().all())

        return books, total

    async def create(self, db: AsyncSession, obj_in: BookCreate) -> Book:
        """Yangi kitob yozuvini bazaga qo'shish."""
        book_data = obj_in.model_dump()
        db_obj = Book(**book_data)
        db.add(db_obj)
        await db.commit()
        await db.refresh(db_obj)
        return db_obj

    async def update(
        self, db: AsyncSession, db_obj: Book, update_data: dict[str, Any] | BookUpdate
    ) -> Book:
        """Mavjud kitob ma'lumotlarini yangilash."""
        if isinstance(update_data, dict):
            values = update_data
        else:
            values = update_data.model_dump(exclude_unset=True)

        for field, value in values.items():
            if hasattr(db_obj, field):
                setattr(db_obj, field, value)

        await db.commit()
        await db.refresh(db_obj)
        return db_obj

    async def delete(self, db: AsyncSession, db_obj: Book) -> None:
        """Kitobni bazadan o'chirish."""
        await db.delete(db_obj)
        await db.commit()

    async def search_and_filter(
        self, db: AsyncSession, filters: BookFilterParams
    ) -> tuple[list[Book], int]:
        """Kitoblarni ko'p parametrli qidirish, filtrlash, saralash va sahifalash."""
        conditions = []

        if filters.query and filters.query.strip():
            q_clean = normalize_search_text(filters.query)
            # LIKE uchun maxsus belgilarni ekranlash (%, _)
            pattern = f"%{_escape_like(q_clean)}%"
            conditions.append(
                or_(
                    _sql_normalized(Book.title).like(pattern, escape="\\"),
                    _sql_normalized(Book.author).like(pattern, escape="\\"),
                    _sql_normalized(Book.genre).like(pattern, escape="\\"),
                    _sql_normalized(Book.description).like(pattern, escape="\\"),
                )
            )

        if filters.genre and filters.genre.strip():
            genre_clean = normalize_search_text(filters.genre)
            pattern = f"%{_escape_like(genre_clean)}%"
            conditions.append(
                or_(
                    _sql_normalized(Book.genre).like(pattern, escape="\\"),
                    _sql_normalized(Book.description).like(pattern, escape="\\"),
                )
            )

        if filters.author and filters.author.strip():
            author_clean = normalize_search_text(filters.author)
            pattern = f"%{_escape_like(author_clean)}%"
            conditions.append(_sql_normalized(Book.author).like(pattern, escape="\\"))

        if filters.status and filters.status.strip():
            conditions.append(Book.status == filters.status.strip().lower())

        if filters.year_from is not None:
            conditions.append(Book.year >= filters.year_from)

        if filters.year_to is not None:
            conditions.append(Book.year <= filters.year_to)

        # 1. Total count
        count_stmt = select(func.count()).select_from(Book)
        if conditions:
            count_stmt = count_stmt.where(and_(*conditions))
        count_res = await db.execute(count_stmt)
        total = count_res.scalar() or 0

        # 2. Saralash (Sorting whitelist)
        allowed_sorts = {
            "id": Book.id,
            "title": Book.title,
            "year": Book.year,
            "created_at": Book.created_at,
        }
        sort_col = allowed_sorts.get(filters.sort_by.lower(), Book.id)
        order_by = sort_col.asc() if filters.order.lower() == "asc" else sort_col.desc()

        # 3. Natijalarni olish
        query_stmt = select(Book)
        if conditions:
            query_stmt = query_stmt.where(and_(*conditions))
        query_stmt = query_stmt.order_by(order_by).offset(filters.skip).limit(filters.limit)

        result = await db.execute(query_stmt)
        books = list(result.scalars().all())

        return books, total

    async def search_keywords(
        self,
        db: AsyncSession,
        tokens: list[str],
        genre: str | None = None,
        limit: int = 5,
    ) -> list[Book]:
        """AI agent uchun: bir nechta kalit so'zni bitta SQL so'rovida qidirish.

        Kalit so'zlar faqat nom/muallif bo'yicha qidiriladi; janr alohida parametr
        sifatida kelganda qo'shimcha shart sifatida ishlatiladi. Bu tasodifiy
        janr mosligi tufayli noto'g'ri kitob tavsiya qilinishining oldini oladi.
        """
        if not tokens and not genre:
            return []

        conditions = []
        for token in tokens:
            clean = normalize_search_text(token)
            pattern = f"%{_escape_like(clean)}%"
            conditions.append(
                or_(
                    _sql_normalized(Book.title).like(pattern, escape="\\"),
                    _sql_normalized(Book.author).like(pattern, escape="\\"),
                )
            )
        if not conditions and genre:
            clean_genre = normalize_search_text(genre)
            conditions.append(
                _sql_normalized(Book.genre).like(
                    f"%{_escape_like(clean_genre)}%", escape="\\"
                )
            )

        stmt = select(Book)
        if conditions:
            stmt = stmt.where(or_(*conditions))
        if genre and tokens:
            # Janr qo'shimcha filtr: topilgan kitoblar shu janrda bo'lishi kerak
            clean_genre = normalize_search_text(genre)
            stmt = stmt.where(
                _sql_normalized(Book.genre).like(
                    f"%{_escape_like(clean_genre)}%", escape="\\"
                )
            )
        stmt = stmt.order_by(Book.id.asc()).limit(limit)
        result = await db.execute(stmt)
        return list(result.scalars().all())

    async def get_all_genres(self, db: AsyncSession) -> list[str]:
        """Bazadagi mavjud barcha unikal janrlar ro'yxatini qaytarish."""
        stmt = select(Book.genre).distinct().order_by(Book.genre.asc())
        result = await db.execute(stmt)
        return [row[0] for row in result.all() if row[0]]

    async def get_shelf_map(self, db: AsyncSession) -> dict[str, list[str]]:
        """Janr -> unikal javon manzillari xaritasi (agent FAQ uchun)."""
        stmt = select(Book.genre, Book.shelf_location).where(
            Book.shelf_location.is_not(None)
        )
        result = await db.execute(stmt)
        shelves: dict[str, list[str]] = {}
        for genre, location in result.all():
            if not genre or not location:
                continue
            locations = shelves.setdefault(genre, [])
            if location not in locations:
                locations.append(location)
        return shelves

    async def has_active_loans(self, db: AsyncSession, book_id: int) -> bool:
        """Kitobda faol ijara yoki navbat borligini tekshirish."""
        borrow_exists = exists(
            select(Borrow.id).where(
                Borrow.book_id == book_id,
                Borrow.status.in_(
                    [BorrowStatus.ACTIVE.value, BorrowStatus.OVERDUE.value]
                ),
            )
        )
        reservation_exists = exists(
            select(Reservation.id).where(
                Reservation.book_id == book_id,
                Reservation.status.in_(
                    [ReservationStatus.WAITING.value, ReservationStatus.NOTIFIED.value]
                ),
            )
        )
        result = await db.execute(
            select(or_(borrow_exists, reservation_exists))
        )
        return bool(result.scalar_one())


def _escape_like(value: str) -> str:
    """LIKE naqshidagi maxsus belgilarni ekranlash (foydalanuvchi `%` yozsa ham)."""
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


book_repo = BookRepository()
