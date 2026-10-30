# [Fayl maqsadi: AI yordamchi agent uchun avtomatlashtirilgan testlar]
import pytest
from httpx import ASGITransport, AsyncClient

from backend.app.db.seed import seed_admin, seed_books
from backend.app.db.session import create_tables
from backend.app.main import app


@pytest.fixture(autouse=True)
async def setup_db():
    await create_tables()
    await seed_admin()
    await seed_books()


async def chat(message: str, session_id: str | None = None) -> dict:
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        response = await ac.post(
            "/api/v1/agent/chat",
            json={"message": message, "session_id": session_id},
        )
    assert response.status_code == 200, response.text
    return response.json()


@pytest.mark.asyncio
async def test_faq_endpoint():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        response = await ac.get("/api/v1/agent/faq")
    assert response.status_code == 200
    items = response.json()["items"]
    assert len(items) >= 3
    assert all(item["question"] and item["answer"] for item in items)


@pytest.mark.asyncio
async def test_chat_greeting():
    data = await chat("Assalomu alaykum")
    assert "ARM Ziyo" in data["response_text"]
    assert data["session_id"]
    assert data["intent"] == "greeting"


@pytest.mark.asyncio
async def test_chat_library_hours():
    data = await chat("Kutubxona qachon ochiq?")
    assert data["intent"] == "faq"
    assert "08:30" in data["response_text"]
    assert "18:00" in data["response_text"]


@pytest.mark.asyncio
async def test_chat_search_programming_books():
    data = await chat("Dasturlash bo'yicha kitob bormi?")
    assert data["recommended_books"]
    for book in data["recommended_books"]:
        assert book["id"]
        assert book["title"]
        assert "Dasturlash" in book["genre"]


@pytest.mark.asyncio
async def test_chat_book_location():
    data = await chat("Clean Code qayerda?")
    assert "Clean Code" in data["response_text"]
    assert "2-qavat" in data["response_text"]
    assert data["recommended_books"][0]["title"] == "Clean Code"


@pytest.mark.asyncio
async def test_chat_recommendations_are_real_books():
    data = await chat("Menga kitob tavsiya qil")
    assert data["recommended_books"]
    assert all(book["status"] == "available" for book in data["recommended_books"])
    assert all(book["shelf_location"] for book in data["recommended_books"])


@pytest.mark.asyncio
async def test_chat_unknown_book_falls_back_to_recommendations():
    data = await chat("Marsliklar tarixi kitobi bormi?")
    assert "topilmadi" in data["response_text"]
    assert data["recommended_books"]


@pytest.mark.asyncio
async def test_chat_session_id_is_preserved():
    first = await chat("Salom")
    second = await chat("Ish vaqti qanday?", session_id=first["session_id"])
    assert second["session_id"] == first["session_id"]


@pytest.mark.asyncio
async def test_clear_session():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        response = await ac.delete("/api/v1/agent/session/test-session")
    assert response.status_code == 200
    assert "tozalandi" in response.json()["message"]


@pytest.mark.asyncio
async def test_chat_rejects_empty_message():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        response = await ac.post("/api/v1/agent/chat", json={"message": ""})
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_chat_rejects_too_long_message():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        response = await ac.post("/api/v1/agent/chat", json={"message": "a" * 2001})
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_chat_genres():
    data = await chat("Qanday janrlar bor?")
    assert data["intent"] == "genres"
    assert "Dasturlash" in data["response_text"]


@pytest.mark.asyncio
async def test_chat_general_question_never_returns_500():
    data = await chat("Menga qiziqarli sarguzasht asar kerak")
    assert data["response_text"]
    assert data["session_id"]
