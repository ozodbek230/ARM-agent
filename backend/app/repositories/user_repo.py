# [Fayl maqsadi: Foydalanuvchilar uchun Data Access Layer (Repository)]
from typing import Any

from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.exceptions import ConflictError
from backend.app.models.user import User


class UserRepository:
    """Foydalanuvchilar ma'lumotlar bazasi amallari (Data Access Layer)."""

    async def get_by_id(self, db: AsyncSession, user_id: int) -> User | None:
        result = await db.execute(select(User).where(User.id == user_id))
        return result.scalar_one_or_none()

    async def get_by_username_or_email(
        self, db: AsyncSession, value: str
    ) -> User | None:
        """Login yoki email bo'yicha foydalanuvchini topish."""
        result = await db.execute(
            select(User).where(
                (User.username == value) | (User.email == value)
            )
        )
        return result.scalar_one_or_none()

    async def get_all(
        self,
        db: AsyncSession,
        skip: int = 0,
        limit: int = 20,
        q: str | None = None,
    ) -> tuple[list[User], int]:
        """Barcha foydalanuvchilar ro'yxati (admin/librarian uchun)."""
        conditions = []
        if q and q.strip():
            pattern = f"%{q.strip().lower()}%"
            conditions.append(
                or_(
                    func.lower(User.username).like(pattern),
                    func.lower(User.email).like(pattern),
                    func.lower(func.coalesce(User.full_name, "")).like(pattern),
                )
            )

        count_stmt = select(func.count()).select_from(User)
        if conditions:
            count_stmt = count_stmt.where(*conditions)
        total = (await db.execute(count_stmt)).scalar() or 0

        stmt = select(User)
        if conditions:
            stmt = stmt.where(*conditions)
        stmt = stmt.order_by(User.id.asc()).offset(skip).limit(limit)
        result = await db.execute(stmt)
        return list(result.scalars().all()), total

    async def create(self, db: AsyncSession, user: User) -> User:
        db.add(user)
        await db.commit()
        await db.refresh(user)
        return user

    async def update(
        self, db: AsyncSession, user: User, values: dict[str, Any]
    ) -> User:
        for field, value in values.items():
            if hasattr(user, field):
                setattr(user, field, value)
        try:
            await db.commit()
        except IntegrityError:
            await db.rollback()
            raise ConflictError(
                detail="Bunday email yoki username allaqachon ro'yxatdan o'tgan"
            )
        await db.refresh(user)
        return user


user_repo = UserRepository()
