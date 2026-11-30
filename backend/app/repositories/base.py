# [Fayl maqsadi: Repositoriyalar uchun umumiy asosiy klass]
from typing import Any, Generic, TypeVar

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.db.base import Base

ModelT = TypeVar("ModelT", bound=Base)


class BaseRepository(Generic[ModelT]):
    """Oddiy CRUD amallari uchun umumiy repository asosi."""

    model: type[ModelT]

    async def get_by_id(self, db: AsyncSession, obj_id: int) -> ModelT | None:
        result = await db.execute(select(self.model).where(self.model.id == obj_id))
        return result.scalar_one_or_none()

    async def add(self, db: AsyncSession, obj: ModelT) -> ModelT:
        db.add(obj)
        await db.flush()
        await db.refresh(obj)
        return obj

    async def delete(self, db: AsyncSession, obj: ModelT) -> None:
        await db.delete(obj)
        await db.flush()

    async def update(
        self, db: AsyncSession, obj: ModelT, values: dict[str, Any]
    ) -> ModelT:
        for field, value in values.items():
            if hasattr(obj, field):
                setattr(obj, field, value)
        await db.flush()
        await db.refresh(obj)
        return obj
