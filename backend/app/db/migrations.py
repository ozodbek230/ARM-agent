# [Fayl maqsadi: Mavjud bazaga idempotent migratsiyalar (SQLite va PostgreSQL uchun)]
import logging

from sqlalchemy import inspect, text
from sqlalchemy.engine import Connection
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

# (jadval, ustun, DDL turi, standart qiymat) — eski bazalarga ustun qo'shish.
# Alembic kiritilmaguncha eng kichik xavfsiz migratsiya mexanizmi.
COLUMNS: tuple[tuple[str, str, str, str], ...] = (
    ("borrows", "extension_count", "INTEGER", "0"),
)


def _apply_migrations_sync(connection: Connection) -> None:
    """Ustunlarni qo'shish va indekslarni yaratish (dialektga bog'liq emas)."""
    inspector = inspect(connection)
    existing_tables = set(inspector.get_table_names())

    # 1. Yetishmayotgan ustunlar
    for table, column, ddl_type, default in COLUMNS:
        if table not in existing_tables:
            continue
        columns = {col["name"] for col in inspector.get_columns(table)}
        if column in columns:
            continue
        try:
            connection.execute(
                text(
                    f"ALTER TABLE {table} ADD COLUMN {column} {ddl_type} "
                    f"NOT NULL DEFAULT {default}"
                )
            )
            logger.info("Migratsiya: %s.%s ustuni qo'shildi", table, column)
        except Exception as exc:  # noqa: BLE001 — eski sxemada ustun turi farq qilishi mumkin
            logger.warning(
                "Migratsiya o'tkazib yuborildi (%s.%s): %s", table, column, exc
            )

    # 2. Yetishmayotgan indekslar (inspector keshini yangilash uchun qayta o'qiladi)
    inspector = inspect(connection)
    for index_name, table, columns in INDEXES:
        if table not in existing_tables:
            continue
        existing_indexes = {idx["name"] for idx in inspector.get_indexes(table)}
        if index_name in existing_indexes:
            continue
        cols = ", ".join(columns)
        try:
            connection.execute(text(f"CREATE INDEX {index_name} ON {table} ({cols})"))
            logger.info("Migratsiya: %s indeksi yaratildi", index_name)
        except Exception as exc:  # noqa: BLE001 — eski bazada ustun yo'q bo'lishi mumkin
            logger.warning("Migratsiya o'tkazib yuborildi (%s): %s", index_name, exc)


async def run_migrations(engine: AsyncEngine) -> None:
    """Jadvallar yaratilgandan keyin bajariladigan xavfsiz migratsiyalar.

    SQLAlchemy `inspect()` ishlatiladi, shuning uchun SQLite'ga xos
    `sqlite_master` so'rovlari yo'q — PostgreSQL (asyncpg) ham ishlaydi.
    """
    async with engine.begin() as conn:
        await conn.run_sync(_apply_migrations_sync)

        # WAL rejimi: faqat SQLite uchun. PRAGMA doimiy saqlanadi, har ulanishda takrorlanmaydi.
        if "sqlite" in str(engine.url):
            try:
                await conn.execute(text("PRAGMA journal_mode=WAL"))
                await conn.execute(text("PRAGMA synchronous=NORMAL"))
                await conn.execute(text("PRAGMA busy_timeout=5000"))
            except Exception as exc:  # noqa: BLE001
                logger.warning("SQLite PRAGMA sozlanmadi: %s", exc)
