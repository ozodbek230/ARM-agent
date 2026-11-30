# [Fayl maqsadi: Mavjud SQLite bazasiga idempotent migratsiyalar (ma'lumot yo'qotmasdan)]
import logging

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine

logger = logging.getLogger(__name__)

# (index nomi, jadval, ustunlar) — mavjud bo'lmaganlari yaratiladi.
INDEXES: tuple[tuple[str, str, tuple[str, ...]], ...] = (
    ("ix_books_status", "books", ("status",)),
    ("ix_books_year", "books", ("year",)),
    ("ix_borrows_status", "borrows", ("status",)),
    ("ix_borrows_due_date", "borrows", ("due_date",)),
    ("ix_borrows_book_status", "borrows", ("book_id", "status")),
    ("ix_borrows_user_status", "borrows", ("user_id", "status")),
    ("ix_reservations_status", "reservations", ("status",)),
    ("ix_reservations_book_status", "reservations", ("book_id", "status")),
    ("ix_reservations_user_status", "reservations", ("user_id", "status")),
)


async def run_migrations(engine: AsyncEngine) -> None:
    """Jadvallar yaratilgandan keyin bajariladigan xavfsiz migratsiyalar."""
    async with engine.begin() as conn:
        # mavjud jadval nomlari (create_all oldidan yaratilmagan bo'lsa ham xato bermaydi)
        existing_tables = {
            row[0]
            for row in (
                await conn.execute(
                    text("SELECT name FROM sqlite_master WHERE type = 'table'")
                )
            ).all()
        }

        for index_name, table, columns in INDEXES:
            if table not in existing_tables:
                continue
            exists = await conn.execute(
                text("SELECT 1 FROM sqlite_master WHERE type = 'index' AND name = :name"),
                {"name": index_name},
            )
            if exists.scalar_one_or_none() is not None:
                continue
            cols = ", ".join(columns)
            try:
                await conn.execute(
                    text(f"CREATE INDEX {index_name} ON {table} ({cols})")
                )
                logger.info("Migratsiya: %s indeksi yaratildi", index_name)
            except Exception as exc:  # noqa: BLE001 — eski bazada ustun yo'q bo'lishi mumkin
                logger.warning("Migratsiya o'tkazib yuborildi (%s): %s", index_name, exc)

        # WAL rejimi: faqat SQLite uchun. PRAGMA doimiy saqlanadi, har ulanishda takrorlanmaydi.
        if "sqlite" in str(engine.url):
            try:
                await conn.execute(text("PRAGMA journal_mode=WAL"))
                await conn.execute(text("PRAGMA synchronous=NORMAL"))
                await conn.execute(text("PRAGMA busy_timeout=5000"))
            except Exception as exc:  # noqa: BLE001
                logger.warning("SQLite PRAGMA sozlanmadi: %s", exc)
