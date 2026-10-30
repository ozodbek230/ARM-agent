# [Fayl maqsadi: AI agent uchun yuqori darajadagi service fasadi]
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.schemas.ai import (
    ChatRequest,
    ChatResponse,
    ClearSessionResponse,
    FAQItem,
    FAQResponse,
)
from backend.app.services.ai_agent.agent import library_agent
from backend.app.services.ai_agent.memory import memory
from backend.app.services.ai_agent.prompts import FAQ_ITEMS


class AIAgentService:
    """AI agent bilan ishlash uchun FastAPI service qatlami."""

    async def chat(self, db: AsyncSession, request: ChatRequest) -> ChatResponse:
        return await library_agent.chat(db, request)

    def get_faq(self) -> FAQResponse:
        return FAQResponse(items=[FAQItem(**item) for item in FAQ_ITEMS])

    def clear_session(self, session_id: str) -> ClearSessionResponse:
        memory.clear(session_id)
        return ClearSessionResponse(message="Suhbat sessiyasi tozalandi")


ai_agent_service = AIAgentService()
