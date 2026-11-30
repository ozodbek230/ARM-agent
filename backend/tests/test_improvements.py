# [Fayl maqsadi: Optimallashtirish va yangi funksiyalar uchun regress testlari]
import asyncio

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

from backend.app.db.seed import seed_admin, seed_books
from backend.app.repositories.book_repo import book_repo
from backend.app.db.session import AsyncSessionLocal, create_tables, engine
from backend.app.main import app
from backend.app.models.book import Book
from backend.app.schemas.book import BookFilterParams
from backend.app.services.ai_agent.agent import library_agent
from backend.app.schemas.ai import ChatRequest


@pytest.fixture(autouse=True)
async def setup_db():
    await create_tables()
    await seed_admin()
    await seed_books()
    yield


async def _token(client: AsyncClient, username: str, password: str) -> str:
    response = await client.post(
        "/api/v1/auth/login",
        json={"username": username, "password": password},
    )
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


@pytest.mark.asyncio
async def test_migrations_add_indexes_idempotently():
    """Migratsiya barcha kerakli indekslarni yaratadi va qayta chaqirilsa ham xato bermaydi."""
    await create_tables()
    await create_tables()
    async with engine.connect() as conn:
        names = {
            row[0]
            for row in (await conn.execute(text("SELECT name FROM sqlite_master WHERE type='index'"))).all()
        }
    for expected in (
        "ix_books_status", "ix_books_year", "ix_borrows_status", "ix_borrows_due_date",
        "ix_borrows_book_status", "ix_borrows_user_status",
    ):
        assert expected in names


@pytest.mark.asyncio
async def test_sqlite_wal_enabled():
    async with engine.connect() as conn:
        mode = (await conn.execute(text("PRAGMA journal_mode"))).scalar()
    assert str(mode).lower() == "wal"


@pytest.mark.asyncio
async def test_search_includes_genre_and_description():
    """Qidiruv matni janr va tavsifda ham izlanadi, apostroflar normallashtiriladi."""
    async with AsyncSessionLocal() as db:
        book = Book(
            title="Test asar", author="Test muallif", genre="Fantastika",
            year=2020, shelf_location="1-qavat", status="available",
            description="O'tkan kunlar haqida hikoya",
        )
        db.add(book)
        await db.commit()

        items, total = await book_repo.search_and_filter(
            db, BookFilterParams(query="O‘TKAN")
        )
        assert total >= 1
        assert any(b.id == book.id for b in items)


@pytest.mark.asyncio
async def test_concurrent_borrow_only_one_succeeds():
    """Bir vaqtda bir kitobni olishga bir necha urinishdan faqat bittasi muvaffaqiyatli."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        token = await _token(ac, "talaba", "talaba123")
        headers = {"Authorization": f"Bearer {token}"}
        books = (await ac.get("/api/v1/books")).json()["items"]
        book_id = next(b["id"] for b in books if b["status"] == "available")

        results = await asyncio.gather(
            *[
                ac.post("/api/v1/borrows", json={"book_id": book_id}, headers=headers)
                for _ in range(4)
            ]
        )
        assert [r.status_code for r in results].count(201) == 1
        assert all(r.status_code in (201, 400) for r in results)


@pytest.mark.asyncio
async def test_extend_due_date():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        token = await _token(ac, "talaba", "talaba123")
        headers = {"Authorization": f"Bearer {token}"}
        books = (await ac.get("/api/v1/books")).json()["items"]
        book_id = next(b["id"] for b in books if b["status"] == "available")
        borrow = await ac.post(
            "/api/v1/borrows", json={"book_id": book_id, "days": 7}, headers=headers
        )
        assert borrow.status_code == 201
        old_due = borrow.json()["due_date"]

        extended = await ac.post(
            "/api/v1/borrows/extend",
            json={"borrow_id": borrow.json()["id"], "days": 5},
            headers=headers,
        )
        assert extended.status_code == 200, extended.text
        assert extended.json()["due_date"] > old_due


@pytest.mark.asyncio
async def test_admin_lists_and_stats():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        admin_token = await _token(ac, "admin@arm.uz", "admin123")
        student_token = await _token(ac, "talaba", "talaba123")
        admin_headers = {"Authorization": f"Bearer {admin_token}"}
        student_headers = {"Authorization": f"Bearer {student_token}"}

        for path in (
            "/api/v1/borrows/all",
            "/api/v1/borrows/reservations/all",
            "/api/v1/borrows/users/all",
            "/api/v1/borrows/stats",
        ):
            assert (await ac.get(path, headers=admin_headers)).status_code == 200
            assert (await ac.get(path, headers=student_headers)).status_code == 403

        stats = (await ac.get("/api/v1/borrows/stats", headers=admin_headers)).json()
        assert stats["total_books"] >= 10
        assert stats["total_users"] >= 2


@pytest.mark.asyncio
async def test_agent_uses_session_history():
    """Agent sessiya xotirasini o'qiydi va saqlaydi."""
    from backend.app.services.ai_agent.memory import memory

    session_id = "test-history-session"
    memory.clear(session_id)
    request = ChatRequest(message="Salom", session_id=session_id)
    async with AsyncSessionLocal() as db:
        first = await library_agent.chat(db, request)
    assert first.session_id == session_id
    history = memory.get(session_id)
    assert [item["role"] for item in history] == ["user", "assistant"]
    memory.clear(session_id)
