# [Fayl maqsadi: Autentifikatsiya uchun Pydantic sxemalari (Login, Token, Refresh)]
from pydantic import BaseModel, Field

from backend.app.schemas.user import MAX_PASSWORD_CHARS


class LoginRequest(BaseModel):
    username: str = Field(description="Foydalanuvchi nomi yoki elektron pochtasi")
    # Uzun parol 422 emas, oddiy 401 bo'lib qaytishi kerak: chegara baytda
    # security.verify_password ichida tekshiriladi.
    password: str = Field(description="Foydalanuvchi paroli")


class HemisLoginRequest(BaseModel):
    login: str = Field(min_length=3, max_length=255, description="HEMIS tizimidagi login")
    password: str = Field(
        min_length=6,
        max_length=MAX_PASSWORD_CHARS,
        description="HEMIS tizimidagi parol (bcrypt chegarasi: 64 belgi)",
    )
    full_name: str | None = Field(default=None, max_length=255, description="Foydalanuvchining to'liq ismi")


class TokenResponse(BaseModel):
    access_token: str = Field(description="JWT Access token")
    refresh_token: str = Field(description="JWT Refresh token")
    token_type: str = Field(default="bearer", description="Token turi")


class RefreshRequest(BaseModel):
    refresh_token: str = Field(description="Yangi access token olish uchun refresh token")
