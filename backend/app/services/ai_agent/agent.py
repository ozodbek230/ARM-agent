# [Fayl maqsadi: ARM Ziyo gibrid agentining yadro mantiqi]
import logging
import uuid

import httpx
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.config import settings
from backend.app.models.book import Book
from backend.app.schemas.ai import ChatRequest, ChatResponse
from backend.app.schemas.book import BookResponse
from backend.app.services.ai_agent import tools
from backend.app.services.ai_agent.memory import memory
from backend.app.services.ai_agent.prompts import (
    FALLBACK_TEXT,
    GREETING_TEXT,
    SUGGESTED_ACTIONS,
    SYSTEM_PROMPT,
    THANKS_TEXT,
)

logger = logging.getLogger(__name__)

STATUS_LABELS = {
    "available": "bo'sh, ijaraga olish mumkin",
    "borrowed": "band, navbatga yozilish mumkin",
    "reserved": "navbat uchun saqlangan",
}


class LibraryAgent:
    """Qoidaga asoslangan, real bazadan ishlaydigan kutubxona agenti."""

    def _detect_intent(self, text: str) -> str:
        lowered = text.lower()
        if any(word in lowered for word in ("salom", "assalomu", "alaykum", "hayrli kun")):
            return "greeting"
        if any(word in lowered for word in ("rahmat", "tashakkur", "minnatdor")):
            return "thanks"
        if any(
            word in lowered
            for word in (
                "ish vaqti", "qachon ochiq", "qachon yopiq", "jadval", "dam olish",
                "navbat", "bron", "qoida", "necha kun", "muddat", "a'zo",
                "ro'yxatdan", "jarima", "limit", "nechta kitob",
            )
        ):
            return "faq"
        if any(word in lowered for word in ("janrlar", "qanday janr", "janrlar ro'yxati")):
            return "genres"
        if any(
            word in lowered
            for word in ("qayerda", "javon", "qavat", "joylash", "bormi", "mavjudmi", "bandmi", "bo'shmi")
        ):
            return "availability"
        if any(
            word in lowered
            for word in ("tavsiya", "maslahat", "nima o'qi", "qanday kitob", "taklif")
        ):
            return "recommend"
        if any(word in lowered for word in ("kitob", "qidir", "top", "muallif", "janr")):
            return "search"
        return "general"

    def _book_responses(self, books: list[Book]) -> list[BookResponse]:
        return [BookResponse.model_validate(book) for book in books]

    def _status_text(self, book: Book) -> str:
        return STATUS_LABELS.get(book.status, book.status)

    async def _try_llm(
        self,
        text: str,
        context_books: list[Book],
        history: list[dict[str, str]] | None = None,
    ) -> str | None:
        if not settings.GEMINI_API_KEY or settings.AI_TIMEOUT_SECONDS <= 0:
            return None

        context = "\n".join(
            f"- {book.title} | {book.author} | {book.status} | {book.shelf_location}"
            for book in context_books
        ) or "(bazada mos kitob topilmadi)"
        history_text = "\n".join(
            f"{item['role']}: {item['content']}" for item in (history or [])
        )
        prompt = (
            f"{SYSTEM_PROMPT}\n\nBazadagi kitoblar:\n{context}\n\n"
            f"Suhbat tarixi:\n{history_text or '(yoq)'}\n\nFoydalanuvchi: {text}"
        )
        url = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"{settings.AI_MODEL}:generateContent"
        )
        try:
            async with httpx.AsyncClient(timeout=settings.AI_TIMEOUT_SECONDS) as client:
                response = await client.post(
                    url,
                    params={"key": settings.GEMINI_API_KEY},
                    json={"contents": [{"parts": [{"text": prompt}]}]},
                )
                response.raise_for_status()
                data = response.json()
                return data["candidates"][0]["content"]["parts"][0]["text"].strip()
        except Exception as exc:
            logger.warning("Gemini javob bermadi, offline rejimga o'tildi: %s", exc)
            return None

    async def chat(self, db: AsyncSession, request: ChatRequest) -> ChatResponse:
        session_id = request.session_id or uuid.uuid4().hex
        text = request.message.strip()
        history = memory.get(session_id)
        intent = self._detect_intent(text)
        books: list[Book] = []
        response_text = FALLBACK_TEXT
        actions = list(SUGGESTED_ACTIONS)

        if intent == "greeting":
            name = f", {request.full_name}" if request.full_name else ""
            response_text = f"{GREETING_TEXT}{name}!"
            actions = ["Kitob nomini yozing", "Ish vaqtini so'rang", "Navbat qoidalari"]
        elif intent == "thanks":
            response_text = THANKS_TEXT
            actions = ["Yana kitob qidirish"]
        elif intent == "faq":
            faq = tools.tool_library_faq(
                text, await tools.tool_get_shelf_map(db)
            )
            if faq:
                response_text = faq["answer"]
                actions = ["Kitob qidirish", "Navbat qoidalari"]
            else:
                response_text = FALLBACK_TEXT
        elif intent == "genres":
            genres = await tools.tool_get_genres(db)
            response_text = (
                "Mavjud janrlar: " + ", ".join(genres) + "."
                if genres
                else "Hozircha janrlar ro'yxati bo'sh."
            )
            actions = ["Janr bo'yicha kitob qidirish"]
        elif intent in ("availability", "search", "recommend"):
            genres = await tools.tool_get_genres(db)
            matched_genre = next(
                (genre for genre in genres if genre.lower() in text.lower()), None
            )
            books = await tools.tool_search_books(
                db, text, genre=matched_genre, limit=5
            )

            if intent == "availability" and books:
                book = books[0]
                response_text = (
                    f"'{book.title}' — {self._status_text(book)}. "
                    f"Joylashuvi: {book.shelf_location}."
                )
                books = [book]
                actions = ["Navbatga yozilish", "Boshqa kitob qidirish"]
            elif books:
                response_text = f"Bazadan {len(books)} ta kitob topdim:"
                actions = ["Kitobni tanlash", "Boshqa kitob qidirish"]
            elif intent == "recommend":
                books = await tools.tool_get_recommendations(db, limit=5)
                response_text = "Hozir bo'sh turgan kitoblardan tavsiya qilaman:"
            else:
                books = await tools.tool_get_recommendations(db, limit=3)
                response_text = (
                    "Bu so'rov bo'yicha aniq kitob topilmadi. "
                    "Mana shu kitoblarni tavsiya qilaman:"
                )
        else:
            books = await tools.tool_search_books(db, text, limit=3)
            if books:
                response_text = f"Bazadan {len(books)} ta kitob topdim:"
            else:
                books = await tools.tool_get_recommendations(db, limit=3)
                response_text = FALLBACK_TEXT

        # Gemini sozlangan bo'lsa, faqat erkin (general/recommend) savollarda xotira va
        # bazadagi kitoblar bilan javobni boyitamiz. Aniq faktik javoblar (ish vaqti,
        # janrlar ro'yxati, kitob joylashuvi, holati) o'zgartirilmasligi kerak.
        if intent in ("general", "recommend"):
            llm_response = await self._try_llm(text, books, history)
            if llm_response:
                response_text = llm_response

        memory.add(session_id, "user", text)
        memory.add(session_id, "assistant", response_text)

        return ChatResponse(
            response_text=response_text,
            recommended_books=self._book_responses(books),
            suggested_actions=actions,
            session_id=session_id,
            intent=intent,
        )


library_agent = LibraryAgent()
