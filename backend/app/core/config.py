# [Fayl maqsadi: Ilova konfiguratsiyasi va muhit o'zgaruvchilari (pydantic-settings)]
import json
from typing import Annotated, Any

from pydantic import BeforeValidator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Ishlab chiqish uchun standart kalit. Productionda bu qiymat qabul qilinmaydi.
DEFAULT_SECRET_KEY = "arm-super-secret-key-change-in-production-at-least-32-chars"
PRODUCTION_ENVIRONMENTS = {"production", "prod", "staging"}


def _parse_cors_origins(v: Any) -> list[str]:
    if isinstance(v, str):
        v = v.strip()
        if not v:
            return []
        if v.startswith("[") and v.endswith("]"):
            try:
                parsed = json.loads(v)
                if isinstance(parsed, list):
                    return [str(item).strip() for item in parsed]
            except Exception:
                pass
        return [item.strip() for item in v.split(",") if item.strip()]
    if isinstance(v, (list, tuple, set)):
        return [str(item).strip() for item in v]
    return []


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

    PROJECT_NAME: str = "ARM - Axborot Resurs Markazi"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True
    API_V1_STR: str = "/api/v1"

    # Security
    SECRET_KEY: str = DEFAULT_SECRET_KEY
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # Server
    PORT: int = 8000
    HOST: str = "0.0.0.0"

    # Database
    DATABASE_URL: str = "sqlite+aiosqlite:///./arm.db"
    # SQL so'rovlarini loglash: DEBUG dan mustaqil (ishlab chiqarishda ham yoniq bo'lib qolmasligi uchun)
    DATABASE_ECHO: bool = False

    # CORS
    BACKEND_CORS_ORIGINS: Annotated[list[str], BeforeValidator(_parse_cors_origins)] = [
        "http://localhost:3000",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
        "http://127.0.0.1:5500",
        "null",
    ]

    # HEMIS integratsiyasi (demo rejimida birinchi kirishda foydalanuvchi yaratiladi)
    HEMIS_AUTO_REGISTER: bool = True
    HEMIS_EMAIL_DOMAIN: str = "hemis.uz"

    # Demo (seed) hisoblari: productionda o'chiriladi, aks holda oddiy parolli
    # admin/talaba/kutubxonachi akkauntlari ochiq qoladi.
    SEED_DEMO_USERS: bool = True

    # Ijara qoidalari
    MAX_LOAN_EXTENSIONS: int = 2
    MAX_EXTENSION_TOTAL_DAYS: int = 60
    MAX_ACTIVE_RESERVATIONS_PER_BOOK: int = 3

    # AI Agent
    GEMINI_API_KEY: str = ""
    AI_MODEL: str = "gemini-2.5-flash-lite"
    # AI agent uchun LLM javobini kutish vaqti (sekund). 0 — LLM umuman ishlatilmaydi.
    AI_TIMEOUT_SECONDS: float = 6.0
    # LLM xato bersa, qoidaga asoslangan javob dastlabki matnni saqlab qoladi.
    # AI endpointlar uchun daqiqada ruxsat etilgan so'rovlar (IP bo'yicha).
    AI_RATE_LIMIT_PER_MINUTE: int = 30
    # Suhbat sessiyasi xotirasida saqlanadigan maksimal xabarlar soni.
    AI_MAX_HISTORY_MESSAGES: int = 6

    @property
    def is_production(self) -> bool:
        """Muhit ishlab chiqarish (production) ekanligini bildiruvchi yordamchi."""
        return self.ENVIRONMENT.strip().lower() in PRODUCTION_ENVIRONMENTS

    @model_validator(mode="after")
    def _validate_production_settings(self) -> "Settings":
        """Productionda xavfsiz bo'lmagan standart sozlamalarni rad etish."""
        if not self.is_production:
            return self

        problems: list[str] = []
        if self.SECRET_KEY == DEFAULT_SECRET_KEY:
            problems.append("SECRET_KEY standart qiymatda — o'zgartiring")
        if len(self.SECRET_KEY) < 32:
            problems.append("SECRET_KEY kamida 32 belgidan iborat bo'lishi kerak")
        if self.DEBUG:
            problems.append("DEBUG=True — productionda o'chirilishi kerak")
        if self.HEMIS_AUTO_REGISTER and self.SEED_DEMO_USERS:
            problems.append(
                "HEMIS_AUTO_REGISTER va SEED_DEMO_USERS birga yoqilgan — demo hisoblarni o'chiring"
            )

        if problems:
            raise ValueError(
                "Production sozlamalari xavfsiz emas: " + "; ".join(problems)
            )
        return self


settings = Settings()
