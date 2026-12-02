# [Fayl maqsadi: AI agentning ma'lumotlar bazasi bilan ishlovchi vositalari]
import re
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models.book import Book
from backend.app.repositories.book_repo import book_repo
from backend.app.schemas.book import BookFilterParams
from backend.app.services.ai_agent.prompts import FAQ_ITEMS, build_faq_items


__all__ = [
    "extract_keywords",
    "tool_search_books",
    "tool_get_recommendations",
    "tool_get_genres",
    "tool_get_shelf_map",
    "tool_library_faq",
    "tool_faq_items",
]

STOPWORDS = {
    "salom", "assalomu", "alaykum", "rahmat", "iltimos", "menga", "meni",
    "kitob", "kitoblar", "kitobni", "kitoblarini", "bormi", "kerak", "kerakmi",
    "qanday", "qayerda", "qaysi", "uchun", "bilan", "haqida", "haqidagi",
    "bu", "shu", "bir", "va", "yoki", "ham", "eng", "yaxshi", "tavsiya",
    "maslahat", "top", "toping", "topib", "qidir", "qidiring", "qidirib",
    "mavjud", "mavjudmi", "band", "bo'sh", "holati", "nima", "necha",
    "qachon", "ochiq", "yopiq", "ish", "vaqti", "javon", "qavat",
    "joylashuv", "joylashgan", "ayting", "aytib", "bering", "bera",
    "olasizmi", "olaman", "olish", "mumkin", "mumkinmi", "yordam",
    "savol", "javob", "iltimoski", "deb", "bilan", "oz", "o'z",
    "bo'yicha", "boyicha", "haqidagi", "kerakli", "menga",
}


def extract_keywords(text: str) -> list[str]:
    """Matndan qidiruv uchun mazmunli so'zlarni ajratib olish."""
    cleaned = re.sub(r"[^\w\s'-]", " ", text.lower())
    tokens = [token.strip("'-") for token in cleaned.split()]
    return [token for token in tokens if len(token) >= 3 and token not in STOPWORDS]


async def tool_search_books(
    db: AsyncSession,
    keywords: str | None,
    genre: str | None = None,
    limit: int = 5,
) -> list[Book]:
    """Kitoblarni nom, muallif yoki janr bo'yicha bazadan qidirish."""
    tokens = extract_keywords(keywords or "")
    genre_tokens = set(extract_keywords(genre or ""))
    tokens = [token for token in tokens if token not in genre_tokens]

    if not tokens and not genre:
        return []

    # Bitta DB so'rovi: barcha tokenlar OR bilan birlashtiriladi.
    return await book_repo.search_keywords(db, tokens[:4], genre=genre, limit=limit)


async def tool_get_recommendations(db: AsyncSession, limit: int = 5) -> list[Book]:
    """Hozir bo'sh turgan kitoblardan tavsiya tayyorlash."""
    filters = BookFilterParams(
        status="available",
        limit=limit,
        sort_by="year",
        order="desc",
    )
    items, _ = await book_repo.search_and_filter(db, filters)
    if items:
        return items
    items, _ = await book_repo.get_all(db, skip=0, limit=limit)
    return items


async def tool_get_genres(db: AsyncSession) -> list[str]:
    """Bazadagi mavjud janrlarni olish."""
    return await book_repo.get_all_genres(db)


async def tool_get_shelf_map(db: AsyncSession) -> dict[str, list[str]]:
    """Bazadagi janr -> javon manzillari xaritasini tuzish.

    Qo'lda yozilgan `SHELF_MAP` o'rniga real ma'lumot ishlatiladi: yangi kitob
    qo'shilganda javob avtomatik yangilanadi.
    """
    return await book_repo.get_shelf_map(db)


def tool_faq_items(shelves: dict[str, list[str]] | None = None) -> list[dict[str, Any]]:
    """FAQ ro'yxati (javon javobi bazadagi ma'lumot bilan almashtirilgan)."""
    return build_faq_items(shelves)


def tool_library_faq(
    text: str, shelves: dict[str, list[str]] | None = None
) -> dict[str, Any] | None:
    """FAQ bilim bazasidan eng mos javobni topish."""
    lowered = text.lower()
    best_item = None
    best_score = 0
    for item in tool_faq_items(shelves):
        score = sum(1 for keyword in item["keywords"] if keyword in lowered)
        if score > best_score:
            best_item = item
            best_score = score
    return best_item
