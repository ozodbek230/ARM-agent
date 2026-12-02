# [Fayl maqsadi: AI yordamchi agent uchun Pydantic sxemalari]
from pydantic import BaseModel, Field

from backend.app.schemas.book import BookResponse


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000, description="Foydalanuvchi xabari")
    session_id: str | None = Field(
        default=None,
        max_length=100,
        pattern=r"^[A-Za-z0-9_-]{1,100}$",
        description="Suhbat sessiyasi identifikatori (harf, raqam, _ va -)",
    )
    full_name: str | None = Field(default=None, max_length=255, description="Foydalanuvchi ismi (ixtiyoriy)")


class ChatResponse(BaseModel):
    response_text: str = Field(description="Agent javobi")
    recommended_books: list[BookResponse] = Field(default_factory=list, description="Tavsiya etilgan real kitoblar")
    suggested_actions: list[str] = Field(default_factory=list, description="Keyingi qadamlar")
    session_id: str = Field(description="Suhbat sessiyasi identifikatori")
    intent: str = Field(default="general", description="Aniqlangan niyat turi")


class FAQItem(BaseModel):
    question: str
    answer: str
    keywords: list[str] = Field(default_factory=list)


class FAQResponse(BaseModel):
    items: list[FAQItem]


class ClearSessionResponse(BaseModel):
    message: str
