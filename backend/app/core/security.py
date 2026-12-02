# [Fayl maqsadi: Parollarni xeshlash va JWT tokenlarni boshqarish]
from datetime import datetime, timedelta, timezone
from typing import Any
from jose import JWTError, jwt
from passlib.context import CryptContext
from backend.app.core.config import settings
from backend.app.core.exceptions import UnauthorizedError

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# bcrypt faqat birinchi 72 baytni hisobga oladi. Uzunroq parol jimgina kesilib
# qolmasligi (va turli xil parollar bir xil xesh berishi) uchun buni oldini olamiz.
BCRYPT_MAX_BYTES = 72


class PasswordTooLongError(ValueError):
    """Parol bcrypt chegarasidan (72 bayt) uzun bo'lganda ko'tariladi."""


def _encode_password(password: str) -> bytes:
    """Parolni UTF-8 baytga aylantirib, bcrypt chegarasida ekanini tekshirish."""
    encoded = password.encode("utf-8")
    if len(encoded) > BCRYPT_MAX_BYTES:
        raise PasswordTooLongError(
            f"Parol juda uzun: {len(encoded)} bayt (maksimal {BCRYPT_MAX_BYTES} bayt). "
            "Iltimos, qisqaroq parol tanlang."
        )
    return encoded


def hash_password(password: str) -> str:
    """Parolni bcrypt algoritmi orqali xeshlash."""
    _encode_password(password)
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Kiritilgan ochiq parolni xesh bilan solishtirish."""
    try:
        if len(plain_password.encode("utf-8")) > BCRYPT_MAX_BYTES:
            return False
    except Exception:  # noqa: BLE001 — kodlashda kutilmagan xato bo'lsa, kirish rad etiladi
        return False
    try:
        return pwd_context.verify(plain_password, hashed_password)
    except Exception:  # noqa: BLE001 — buzilgan xesh ham 500 emas, 401 bo'lishi kerak
        return False


def create_access_token(data: dict[str, Any], expires_delta: timedelta | None = None) -> str:
    """Access token yaratish (standart amal qilish muddati: ACCESS_TOKEN_EXPIRE_MINUTES)."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire, "type": "access"})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def create_refresh_token(data: dict[str, Any], expires_delta: timedelta | None = None) -> str:
    """Refresh token yaratish (standart amal qilish muddati: REFRESH_TOKEN_EXPIRE_DAYS)."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire, "type": "refresh"})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str) -> dict[str, Any]:
    """JWT tokenni tekshirish va dekodlash. Xatolik bo'lsa 401 Unauthorized qaytaradi."""
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        return payload
    except JWTError:
        raise UnauthorizedError(detail="Token yaroqsiz yoki muddati o'tgan")
