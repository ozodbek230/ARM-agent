# [Fayl maqsadi: AI yordamchi agent REST API endpointlari]
from typing import Annotated

from fastapi import APIRouter, Depends, Path
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.dependencies import get_db
from backend.app.core.exceptions import UnauthorizedError
from backend.app.core.rate_limit import ai_rate_limit
from backend.app.core.security import decode_token
from backend.app.models.user import User
from backend.app.schemas.ai import (
    ChatRequest,
    ChatResponse,
    ClearSessionResponse,
    FAQResponse,
)
from backend.app.services.ai_agent_service import ai_agent_service

router = APIRouter()

# Kiosk va veb-portal ham ishlashi uchun autentifikatsiya majburiy emas, lekin
# token yuborilgan bo'lsa u tekshiriladi va sessiya egasi aniqlanadi.
_optional_bearer = HTTPBearer(auto_error=False)


async def get_optional_user(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None, Depends(_optional_bearer)
    ],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> User | None:
    """Token bo'lsa joriy foydalanuvchini qaytaradi, bo'lmasa None (anonim)."""
    if credentials is None or not credentials.credentials:
        return None

    payload = decode_token(credentials.credentials)
    if payload.get("type") != "access":
        raise UnauthorizedError(detail="Faqat access token qabul qilinadi")

    user_id_str = payload.get("sub")
    if not user_id_str:
        raise UnauthorizedError(detail="Token ma'lumotlari yaroqsiz")
    try:
        user_id = int(user_id_str)
    except (ValueError, TypeError):
        raise UnauthorizedError(detail="Token identifikatori noto'g'ri formatda")

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if user is None:
        raise UnauthorizedError(detail="Foydalanuvchi tizimda topilmadi")
    return user


@router.post(
    "/chat",
    response_model=ChatResponse,
    summary="AI yordamchi bilan suhbat",
    description=(
        "Kiosk va veb-portaldan yuborilgan savolga real baza asosida javob qaytaradi. "
        "IP bo'yicha daqiqalik limit qo'llanadi."
    ),
    dependencies=[Depends(ai_rate_limit)],
)
async def chat(
    payload: ChatRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User | None, Depends(get_optional_user)],
) -> ChatResponse:
    return await ai_agent_service.chat(db, payload, current_user)


@router.get(
    "/faq",
    response_model=FAQResponse,
    summary="Kutubxona bo'yicha tez-tez so'raladigan savollar",
)
async def get_faq(
    db: Annotated[AsyncSession, Depends(get_db)],
) -> FAQResponse:
    return await ai_agent_service.get_faq(db)


@router.delete(
    "/session/{session_id}",
    response_model=ClearSessionResponse,
    summary="Suhbat sessiyasini tozalash",
    description=(
        "Faqat o'z sessiyasini tozalash mumkin. Anonim (kiosk) sessiyalar uchun "
        "autentifikatsiya talab qilinmaydi, lekin bugungi limit qo'llanadi."
    ),
    dependencies=[Depends(ai_rate_limit)],
)
async def clear_session(
    session_id: Annotated[
        str,
        Path(min_length=1, max_length=100, pattern=r"^[A-Za-z0-9_-]+$"),
    ],
    current_user: Annotated[User | None, Depends(get_optional_user)],
) -> ClearSessionResponse:
    return ai_agent_service.clear_session(session_id, current_user)
