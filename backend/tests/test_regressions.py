# [Fayl maqsadi: Aniqlangan xatolar qayta paydo bo'lmasligi uchun regress testlar]
from datetime import datetime, timedelta, timezone

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from backend.app.db.seed import seed_admin, seed_books
from backend.app.db.session import AsyncSessionLocal, create_tables
from backend.app.main import app, frontend_dist
from backend.app.models.book import Book
from backend.app.models.borrow import Borrow
from backend.app.models.user import User
from backend.app.repositories.borrow_repo import borrow_repo


@pytest.fixture(autouse=True)
async def setup_db():
    await create_tables()
    await seed_admin()
    await seed_books()
    yield


@pytest.fixture(autouse=True)
async def clean_loan_state():
    """Har bir test oldidan ijara/bron yozuvlarini tozalab, kitoblarni bo'sh holatga qaytaradi.

    Aks holda oldingi testlardan qolgan ijaralar "3 ta kitob" limitini to'ldirib qo'yadi.
    """
    from sqlalchemy import delete, func, update

    from backend.app.models.borrow import Borrow, Reservation

    async with AsyncSessionLocal() as db:
        await db.execute(delete(Borrow))
        await db.execute(delete(Reservation))
        await db.execute(update(Book).values(status="available"))
        await db.commit()
        # Seed kitoblar soni yetarli ekaniga ishonch
        total = (await db.execute(select(func.count()).select_from(Book))).scalar() or 0
        assert total >= 3
    yield


@pytest.mark.asyncio
async def test_mark_overdue_with_objects_in_identity_map():
    """Xato: sessiyada yuklangan obyektlar bo'lsa overdue belgilash TypeError berardi.

    Sabab: SQLite naive datetime qaytaradi, Python tomonida esa aware datetime bilan
    solishtirilardi (UPDATE ... synchronize_session).
    """
    async with AsyncSessionLocal() as db:
        book = (await db.execute(select(Book).limit(1))).scalar_one()
        user = (await db.execute(select(User).where(User.username == "talaba"))).scalar_one_or_none()
        if user is None:
            user = User(
                email="regress@arm.uz", username="regress",
                hashed_password="x", role="user",
            )
            db.add(user)
            await db.commit()
            await db.refresh(user)

        now = datetime.now(timezone.utc)
        db.add(
            Borrow(
                user_id=user.id, book_id=book.id,
                borrow_date=now - timedelta(days=20),
                due_date=now - timedelta(days=3),
                status="active",
            )
        )
        await db.commit()

        # Obyektni sessiya xotirasiga yuklaymiz — aynan shu holat ilgari yiqilardi.
        loaded = list((await db.execute(select(Borrow))).scalars().all())
        assert loaded

        marked = await borrow_repo.mark_overdue_borrows(db)
        await db.commit()

    assert marked >= 1


@pytest.mark.asyncio
async def test_datetimes_are_timezone_aware():
    """Bazadan o'qilgan vaqtlar har doim UTC mintaqasi bilan qaytishi kerak."""
    async with AsyncSessionLocal() as db:
        book = (await db.execute(select(Book).limit(1))).scalar_one()
        assert book.created_at.tzinfo is not None
        assert book.created_at.utcoffset() == timedelta(0)


@pytest.mark.asyncio
async def test_borrow_due_date_roundtrip_is_aware():
    """Ijara muddati API orqali aware (offsetli) vaqt sifatida qaytishi kerak."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        login = await ac.post(
            "/api/v1/auth/login", json={"username": "talaba", "password": "talaba123"}
        )
        headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
        books = (await ac.get("/api/v1/books")).json()["items"]
        book_id = next(b["id"] for b in books if b["status"] == "available")

        borrow = await ac.post("/api/v1/borrows", json={"book_id": book_id}, headers=headers)
        assert borrow.status_code == 201, borrow.text

        due = datetime.fromisoformat(borrow.json()["due_date"].replace("Z", "+00:00"))
        assert due.tzinfo is not None

        returned = await ac.post(
            "/api/v1/borrows/return",
            json={"borrow_id": borrow.json()["id"]},
            headers=headers,
        )
        assert returned.status_code == 200


@pytest.mark.asyncio
async def test_overdue_flow_end_to_end():
    """Muddati o'tgan ijara: foydalanuvchi o'zi uzaytira olmaydi, xodim uzaytira oladi.

    Xavfsizlik talabi: aks holda foydalanuvchi muddati o'tgan ijarani o'zi
    uzaytirib, holatni jarimasiz "active" ga qaytarib olardi.
    """
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        login = await ac.post(
            "/api/v1/auth/login", json={"username": "talaba", "password": "talaba123"}
        )
        headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
        books = (await ac.get("/api/v1/books")).json()["items"]
        book_id = next(b["id"] for b in books if b["status"] == "available")
        borrow = await ac.post(
            "/api/v1/borrows", json={"book_id": book_id, "days": 2}, headers=headers
        )
        assert borrow.status_code == 201, borrow.text
        borrow_id = borrow.json()["id"]

    async with AsyncSessionLocal() as db:
        await db.execute(
            __import__("sqlalchemy").update(Borrow)
            .where(Borrow.id == borrow_id)
            .values(due_date=datetime.now(timezone.utc) - timedelta(days=1))
        )
        await db.commit()

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        login = await ac.post(
            "/api/v1/auth/login", json={"username": "talaba", "password": "talaba123"}
        )
        headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

        mine = await ac.get("/api/v1/borrows/my", headers=headers)
        assert mine.status_code == 200, mine.text
        item = next(i for i in mine.json()["items"] if i["id"] == borrow_id)
        assert item["status"] == "overdue"

        # Oddiy foydalanuvchi muddati o'tgan ijarani uzaytira olmaydi.
        blocked = await ac.post(
            "/api/v1/borrows/extend", json={"borrow_id": borrow_id, "days": 7}, headers=headers
        )
        assert blocked.status_code == 400, blocked.text

        # Kutubxonachi esa uzaytirib, holatni active ga qaytara oladi.
        lib_login = await ac.post(
            "/api/v1/auth/login", json={"username": "librarian", "password": "librarian123"}
        )
        lib_headers = {"Authorization": f"Bearer {lib_login.json()['access_token']}"}
        extended = await ac.post(
            "/api/v1/borrows/extend",
            json={"borrow_id": borrow_id, "days": 7},
            headers=lib_headers,
        )
        assert extended.status_code == 200, extended.text
        assert extended.json()["status"] == "active"
        assert extended.json()["extension_count"] == 1


@pytest.mark.asyncio
async def test_spa_routes_serve_index_and_api_still_404():
    """SPA yo'llari index.html qaytarishi, API yo'llari esa 404 bo'lishi kerak."""
    if not (frontend_dist / "index.html").exists():
        pytest.skip("frontend/dist mavjud emas")

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        page = await ac.get("/kitoblarim")
        assert page.status_code == 200
        assert "text/html" in page.headers["content-type"]

        missing_api = await ac.get("/api/v1/mavjud-emas")
        assert missing_api.status_code == 404

        health = await ac.get("/health")
        assert health.status_code == 200
        assert health.json()["status"] == "healthy"


@pytest.mark.asyncio
async def test_agent_factual_answers_do_not_depend_on_llm(monkeypatch):
    """Aniq faktik savollar (janrlar, ish vaqti) LLM javobiga almashtirilmasligi kerak."""
    from backend.app.core.config import settings
    from backend.app.services.ai_agent.agent import library_agent

    async def fake_llm(*args, **kwargs):
        return "LLM tomonidan o'ylab topilgan javob"

    monkeypatch.setattr(library_agent, "_try_llm", fake_llm)

    from backend.app.schemas.ai import ChatRequest
    async with AsyncSessionLocal() as db:
        genres = await library_agent.chat(db, ChatRequest(message="Qanday janrlar bor?"))
        assert genres.intent == "genres"
        assert "Dasturlash" in genres.response_text

        faq = await library_agent.chat(db, ChatRequest(message="Kutubxona qachon ochiq?"))
        assert faq.intent == "faq"
        assert "08:30" in faq.response_text
        assert "LLM" not in faq.response_text

    assert settings is not None


@pytest.mark.asyncio
async def test_reservation_statuses_match_frontend_contract():
    """Bron holatlari backend enumi bilan mos bo'lishi kerak (waiting/notified/completed)."""
    from backend.app.models.borrow import ReservationStatus

    assert {s.value for s in ReservationStatus} == {
        "waiting", "notified", "cancelled", "completed"
    }


@pytest.fixture
async def clean_requests():
    """Kiosk so'rovlarini har test oldidan tozalash."""
    from sqlalchemy import delete

    from backend.app.models.book_request import BookRequest

    async with AsyncSessionLocal() as db:
        await db.execute(delete(BookRequest))
        await db.commit()
    yield


@pytest.mark.asyncio
async def test_kiosk_request_flow_is_real(clean_requests):
    """Kiosk so'rovi bazaga yozilishi, takrorlanmasligi va xodim yopishi kerak."""
    from sqlalchemy import func, select

    from backend.app.models.book_request import BookRequest

    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(Book.id).where(Book.status == "available").limit(1)
        )
        book_id = result.scalar_one()

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        # 1. Anonim (kiosk) so'rov qabul qilinadi
        first = await ac.post("/api/v1/requests", json={"book_id": book_id})
        assert first.status_code == 201, first.text
        request_id = first.json()["id"]
        assert first.json()["status"] == "pending"
        assert first.json()["book"]["id"] == book_id

        # 2. Takroriy bosish yangi yozuv yaratmaydi (409/400)
        second = await ac.post("/api/v1/requests", json={"book_id": book_id})
        assert second.status_code == 400, second.text

        # 3. Anonim foydalanuvchi ro'yxatni ko'ra olmaydi
        assert (await ac.get("/api/v1/requests")).status_code in (401, 403)

        login = await ac.post(
            "/api/v1/auth/login", json={"username": "librarian", "password": "librarian123"}
        )
        assert login.status_code == 200, login.text
        headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

        # 4. Xodim ro'yxatda ko'radi va "berildi" deb yopadi
        listing = await ac.get("/api/v1/requests", headers=headers)
        assert listing.status_code == 200, listing.text
        assert listing.json()["total"] == 1
        assert listing.json()["items"][0]["id"] == request_id

        closed = await ac.patch(
            f"/api/v1/requests/{request_id}", json={"status": "fulfilled"}, headers=headers
        )
        assert closed.status_code == 200, closed.text
        assert closed.json()["status"] == "fulfilled"
        assert closed.json()["handled_at"] is not None

        # 5. Yopilgan so'rov qayta yopilmaydi
        again = await ac.patch(
            f"/api/v1/requests/{request_id}", json={"status": "cancelled"}, headers=headers
        )
        assert again.status_code == 400

    async with AsyncSessionLocal() as db:
        total = (
            await db.execute(select(func.count()).select_from(BookRequest))
        ).scalar()
    assert total == 1
