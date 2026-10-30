# [Fayl maqsadi: Ijara oqimi, navbat va xavfsizlik bo'yicha qo'shimcha testlar]
from datetime import datetime, timedelta, timezone

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import delete, select, update

from backend.app.db.seed import seed_admin, seed_books
from backend.app.db.session import AsyncSessionLocal, create_tables
from backend.app.main import app
from backend.app.models.book import Book
from backend.app.models.borrow import Borrow, Reservation
from backend.app.models.user import User


@pytest.fixture(autouse=True)
async def setup_db():
    await create_tables()
    await seed_admin()
    await seed_books()
    yield
    async with AsyncSessionLocal() as session:
        await session.execute(delete(Reservation))
        await session.execute(delete(Borrow))
        await session.execute(update(Book).values(status="available"))
        await session.execute(
            delete(User).where(User.username.not_in(["admin", "talaba", "librarian"]))
        )
        await session.commit()


async def get_token(login: str, password: str) -> str:
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        response = await ac.post(
            "/api/v1/auth/login",
            json={"username": login, "password": password},
        )
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


async def get_book_ids(count: int) -> list[int]:
    async with AsyncSessionLocal() as session:
        result = await session.execute(select(Book.id).order_by(Book.id.asc()).limit(count))
        return [row[0] for row in result.all()]


@pytest.mark.asyncio
async def test_notified_reservation_can_be_fulfilled():
    student = await get_token("talaba", "talaba123")
    admin = await get_token("admin", "admin123")
    book_id = (await get_book_ids(1))[0]

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        borrow = await ac.post(
            "/api/v1/borrows",
            json={"book_id": book_id},
            headers={"Authorization": f"Bearer {student}"},
        )
        assert borrow.status_code == 201

        reserve = await ac.post(
            "/api/v1/borrows/reservations",
            json={"book_id": book_id},
            headers={"Authorization": f"Bearer {admin}"},
        )
        assert reserve.status_code == 201

        returned = await ac.post(
            "/api/v1/borrows/return",
            json={"book_id": book_id},
            headers={"Authorization": f"Bearer {student}"},
        )
        assert returned.status_code == 200

        fulfilled = await ac.post(
            "/api/v1/borrows",
            json={"book_id": book_id},
            headers={"Authorization": f"Bearer {admin}"},
        )
        assert fulfilled.status_code == 201, fulfilled.text
        assert fulfilled.json()["status"] == "active"

        reservations = await ac.get(
            "/api/v1/borrows/reservations/my",
            headers={"Authorization": f"Bearer {admin}"},
        )
        assert reservations.json()["items"][0]["status"] == "completed"

        book = await ac.get(f"/api/v1/books/{book_id}")
        assert book.json()["status"] == "borrowed"


@pytest.mark.asyncio
async def test_max_three_active_borrows_per_user():
    student = await get_token("talaba", "talaba123")
    book_ids = await get_book_ids(4)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        for book_id in book_ids[:3]:
            response = await ac.post(
                "/api/v1/borrows",
                json={"book_id": book_id},
                headers={"Authorization": f"Bearer {student}"},
            )
            assert response.status_code == 201, response.text

        fourth = await ac.post(
            "/api/v1/borrows",
            json={"book_id": book_ids[3]},
            headers={"Authorization": f"Bearer {student}"},
        )
        assert fourth.status_code == 400
        assert "maksimal 3" in fourth.json()["detail"]


@pytest.mark.asyncio
async def test_public_registration_cannot_create_admin():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        response = await ac.post(
            "/api/v1/auth/register",
            json={
                "email": "hacker@arm.uz",
                "username": "hacker",
                "full_name": "Hacker",
                "password": "secret123",
                "role": "admin",
            },
        )
        assert response.status_code == 201
        assert response.json()["role"] == "user"

        login = await ac.post(
            "/api/v1/auth/login",
            json={"username": "hacker", "password": "secret123"},
        )
        token = login.json()["access_token"]
        me = await ac.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert me.json()["role"] == "user"

        create_book = await ac.post(
            "/api/v1/books",
            json={
                "title": "Ruxsatsiz kitob",
                "author": "Test",
                "genre": "Test",
                "year": 2024,
                "shelf_location": "Test",
            },
            headers={"Authorization": f"Bearer {token}"},
        )
        assert create_book.status_code == 403


@pytest.mark.asyncio
async def test_hemis_login_auto_registers_user():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        first = await ac.post(
            "/api/v1/auth/hemis-login",
            json={"login": "hemis_student", "password": "hemis123", "full_name": "HEMIS Talaba"},
        )
        assert first.status_code == 200, first.text
        token = first.json()["access_token"]

        me = await ac.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert me.status_code == 200
        assert me.json()["username"] == "hemis_student"
        assert me.json()["role"] == "user"

        second = await ac.post(
            "/api/v1/auth/hemis-login",
            json={"login": "hemis_student", "password": "hemis123"},
        )
        assert second.status_code == 200

        wrong = await ac.post(
            "/api/v1/auth/hemis-login",
            json={"login": "hemis_student", "password": "wrongpass"},
        )
        assert wrong.status_code == 401


@pytest.mark.asyncio
async def test_cannot_delete_book_with_active_loan():
    student = await get_token("talaba", "talaba123")
    admin = await get_token("admin", "admin123")
    book_id = (await get_book_ids(1))[0]

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        borrow = await ac.post(
            "/api/v1/borrows",
            json={"book_id": book_id},
            headers={"Authorization": f"Bearer {student}"},
        )
        assert borrow.status_code == 201

        deleted = await ac.delete(
            f"/api/v1/books/{book_id}",
            headers={"Authorization": f"Bearer {admin}"},
        )
        assert deleted.status_code == 409


@pytest.mark.asyncio
async def test_overdue_status_is_marked():
    student = await get_token("talaba", "talaba123")
    book_id = (await get_book_ids(1))[0]

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        borrow = await ac.post(
            "/api/v1/borrows",
            json={"book_id": book_id},
            headers={"Authorization": f"Bearer {student}"},
        )
        assert borrow.status_code == 201

    past = datetime.now(timezone.utc) - timedelta(days=1)
    async with AsyncSessionLocal() as session:
        await session.execute(
            update(Borrow).where(Borrow.book_id == book_id).values(due_date=past)
        )
        await session.commit()

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        my_borrows = await ac.get(
            "/api/v1/borrows/my",
            headers={"Authorization": f"Bearer {student}"},
        )
        assert my_borrows.status_code == 200
        assert my_borrows.json()["items"][0]["status"] == "overdue"
