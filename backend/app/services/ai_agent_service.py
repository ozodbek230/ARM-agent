# [Fayl maqsadi: AI agent uchun yuqori darajadagi service fasadi]
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.exceptions import ForbiddenError
from backend.app.models.user import User
from backend.app.schemas.ai import (
    ChatRequest,
    ChatResponse,
    ClearSessionResponse,
    FAQItem,
    FAQResponse,
)
from backend.app.services.ai_agent.agent import library_agent
from backend.app.services.ai_agent.memory import memory
from backend.app.services.ai_agent.prompts import FAQ_ITEMS, build_faq_items
from backend.app.services.ai_agent.tools import tool_get_shelf_map


def _owner_key(user: User | None) -> str | None:
    """Sessiya egasini aniqlash uchun kalit (anonim kiosk uchun None)."""
    return f"user:{user.id}" if user is not None else None


class AIAgentService:
    """AI agent bilan ishlash uchun FastAPI service qatlami."""

    async def chat(
        self,
        db: AsyncSession,
        request: ChatRequest,
        current_user: User | None = None,
    ) -> ChatResponse:
        """Suhbat. `session_id` boshqa foydalanuvchiga tegishli bo'lsa — 403."""
        owner = _owner_key(current_user)
        if request.session_id and owner is not None:
            existing_owner = memory.owner_of(request.session_id)
            if existing_owner is not None and existing_owner != owner:
                raise ForbiddenError(
                    detail="Bu suhbat sessiyasi boshqa foydalanuvchiga tegishli"
                )

        response = await library_agent.chat(db, request)
        if owner is not None:
            memory.bind_owner(response.session_id, owner)
        return response

    async def get_faq(self, db: AsyncSession | None = None) -> FAQResponse:
        """FAQ ro'yxati. `db` berilsa javon javobi bazadagi real manzillar bilan boyitiladi."""
        items = FAQ_ITEMS
        if db is not None:
            shelves = await tool_get_shelf_map(db)
            items = build_faq_items(shelves)
        return FAQResponse(items=[FAQItem(**item) for item in items])

    def clear_session(
        self, session_id: str, current_user: User | None = None
    ) -> ClearSessionResponse:
        """Sessiyani tozalash. Boshqa foydalanuvchining sessiyasini o'chirib bo'lmaydi."""
        owner = _owner_key(current_user)
        existing_owner = memory.owner_of(session_id)
        if owner is not None and existing_owner is not None and existing_owner != owner:
            raise ForbiddenError(
                detail="Bu suhbat sessiyasi boshqa foydalanuvchiga tegishli"
            )
        memory.clear(session_id)
        return ClearSessionResponse(message="Suhbat sessiyasi tozalandi")


ai_agent_service = AIAgentService()
