# [Fayl maqsadi: Kiosk ijaraga olish so'rovi uchun Pydantic sxemalari]
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from backend.app.schemas.book import BookResponse
from backend.app.schemas.user import UserResponse

BookRequestStatusValue = Literal["pending", "fulfilled", "cancelled"]


class BookRequestCreate(BaseModel):
    """Kioskdan yuboriladigan so'rov (autentifikatsiya talab qilinmaydi)."""

    book_id: int = Field(..., description="Ijaraga olinayotgan kitob identifikatori")
    note: str | None = Field(
        default=None,
        max_length=255,
        description="Ixtiyoriy izoh (masalan, talaba ismi yoki guruhi)",
    )


class BookRequestUpdate(BaseModel):
    """Kutubxonachi so'rov holatini o'zgartirishi."""

    status: BookRequestStatusValue = Field(..., description="Yangi holat")


class BookRequestResponse(BaseModel):
    id: int
    book_id: int
    user_id: int | None = None
    note: str | None = None
    status: str
    created_at: datetime
    handled_at: datetime | None = None
    book: BookResponse | None = None
    user: UserResponse | None = None

    model_config = ConfigDict(from_attributes=True)


class BookRequestListResponse(BaseModel):
    items: list[BookRequestResponse]
    total: int
    skip: int
    limit: int
