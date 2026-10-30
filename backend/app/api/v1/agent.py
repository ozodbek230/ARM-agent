# [Fayl maqsadi: AI yordamchi agent REST API endpointlari]
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.dependencies import get_db
from backend.app.schemas.ai import (
    ChatRequest,
    ChatResponse,
    ClearSessionResponse,
    FAQResponse,
)
from backend.app.services.ai_agent_service import ai_agent_service

router = APIRouter()


@router.post(
    "/chat",
    response_model=ChatResponse,
    summary="AI yordamchi bilan suhbat",
    description="Kiosk va veb-portaldan yuborilgan savolga real baza asosida javob qaytaradi.",
)
async def chat(
    payload: ChatRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ChatResponse:
    return await ai_agent_service.chat(db, payload)


@router.get(
    "/faq",
    response_model=FAQResponse,
    summary="Kutubxona bo'yicha tez-tez so'raladigan savollar",
)
async def get_faq() -> FAQResponse:
    return ai_agent_service.get_faq()


@router.delete(
    "/session/{session_id}",
    response_model=ClearSessionResponse,
    summary="Suhbat sessiyasini tozalash",
)
async def clear_session(session_id: str) -> ClearSessionResponse:
    return ai_agent_service.clear_session(session_id)
