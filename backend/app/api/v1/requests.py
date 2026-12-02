# [Fayl maqsadi: Kiosk "ijaraga olish so'rovi" REST API endpointlari]
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.dependencies import check_role, get_db
from backend.app.core.security import decode_token
from backend.app.models.user import User
from backend.app.schemas.book_request import (
    BookRequestCreate,
    BookRequestListResponse,
    BookRequestResponse,
    BookRequestUpdate,
)
from backend.app.services.book_request_service import book_request_service

router = APIRouter()

# Kiosk anonim ishlaydi: token bo'lsa egasi aniqlanadi, bo'lmasa so'rov anonim qoladi.
_optional_bearer = HTTPBearer(auto_error=False)


async def get_optional_user(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None, Depends(_optional_bearer)
    ],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> User | None:
    """Yaroqli access token bo'lsa foydalanuvchini qaytaradi, aks holda None."""
    if credentials is None or not credentials.credentials:
        return None
    try:
        payload = decode_token(credentials.credentials)
    except Exception:  # noqa: BLE001 — yaroqsiz token anonim so'rovni bloklamaydi
        return None
    if payload.get("type") != "access":
        return None
    try:
        user_id = int(payload.get("sub") or "")
    except (TypeError, ValueError):
        return None
    result = await db.execute(select(User).where(User.id == user_id))
    return result.scalar_one_or_none()


@router.post(
    "",
    response_model=BookRequestResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Kioskdan ijaraga olish so'rovini yuborish",
    description=(
        "Kioskda hisobga kirish yo'q — so'rov kitobga bog'lanadi va kutubxonachi "
        "panelida ko'rinadi. Bir kitob uchun bir vaqtda faqat bitta ochiq so'rov bo'ladi."
    ),
)
async def create_book_request(
    payload: BookRequestCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User | None, Depends(get_optional_user)],
) -> BookRequestResponse:
    return await book_request_service.create(
        db, payload, current_user.id if current_user else None
    )


@router.get(
    "",
    response_model=BookRequestListResponse,
    status_code=status.HTTP_200_OK,
    summary="Kiosk so'rovlari ro'yxati (Admin/Librarian)",
    dependencies=[Depends(check_role(["admin", "librarian"]))],
)
async def list_book_requests(
    db: Annotated[AsyncSession, Depends(get_db)],
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    request_status: str | None = Query(
        None, alias="status", pattern=r"^(pending|fulfilled|cancelled)$"
    ),
) -> BookRequestListResponse:
    return await book_request_service.list_requests(db, skip, limit, request_status)


@router.patch(
    "/{request_id}",
    response_model=BookRequestResponse,
    status_code=status.HTTP_200_OK,
    summary="So'rov holatini yangilash (Admin/Librarian)",
    description="Kitob berilgandan keyin `fulfilled`, rad etilsa `cancelled` qilinadi.",
    dependencies=[Depends(check_role(["admin", "librarian"]))],
)
async def update_book_request(
    request_id: int,
    payload: BookRequestUpdate,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> BookRequestResponse:
    return await book_request_service.update_status(db, request_id, payload)
