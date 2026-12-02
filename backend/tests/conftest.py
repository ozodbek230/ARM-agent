# [Fayl maqsadi: Pytest global sozlamalari va fixturalari]
import os
from pathlib import Path

import pytest

# Testlar hech qachon ishlab chiqish bazasiga tegmasligi uchun alohida DB ishlatamiz.
os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///./test_arm.db"
os.environ["DEBUG"] = "False"
# Testlar tashqi LLM API'ga bog'lanib qolmasligi uchun kalitni o'chiramiz.
# Aks holda agent testlari haqiqiy Gemini javobiga (yoki tarmoq holatiga) bog'lanadi.
os.environ["GEMINI_API_KEY"] = ""

TEST_DB_PATH = Path("test_arm.db")


@pytest.fixture(scope="session", autouse=True)
def prepare_test_database():
    """Test sessiyasi uchun toza vaqtinchalik bazani tayyorlash va oxirida o'chirish."""
    TEST_DB_PATH.unlink(missing_ok=True)
    yield
    TEST_DB_PATH.unlink(missing_ok=True)


@pytest.fixture(autouse=True)
async def cleanup_test_data():
    """Testlar tugagach, testlar davomida qo'shilgan vaqtinchalik yozuvlarni tozalash (idempotentlik uchun)."""
    yield
    from sqlalchemy import delete
    from backend.app.db.session import AsyncSessionLocal
    from backend.app.models.user import User

    async with AsyncSessionLocal() as session:
        stmt = delete(User).where(User.username.not_in(["admin", "talaba", "librarian"]))
        await session.execute(stmt)
        await session.commit()
