# [Fayl maqsadi: Foydalanuvchilar uchun Data Access Layer (Repository)]
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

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
        self, db: AsyncSession, skip: int = 0, limit: int = 20
    ) -> tuple[list[User], int]:
        """Barcha foydalanuvchilar ro'yxati (admin/librarian uchun)."""
        count_res = await db.execute(select(func.count()).select_from(User))
        total = count_res.scalar() or 0
        result = await db.execute(
            select(User).order_by(User.id.asc()).offset(skip).limit(limit)
        )
        return list(result.scalars().all()), total

    async def create(self, db: AsyncSession, user: User) -> User:
        db.add(user)
        await db.commit()
        await db.refresh(user)
        return user


user_repo = UserRepository()
