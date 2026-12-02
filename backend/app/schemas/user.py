# [Fayl maqsadi: Foydalanuvchi ma'lumotlari uchun Pydantic DTO sxemalari]
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

# bcrypt 72 baytdan keyingi qismini hisobga olmaydi — shu sababli parol chegarasi
# baytda emas, belgilarda ham qat'iy nazorat qilinadi (eng yomon holat: 4 baytli belgi).
MAX_PASSWORD_CHARS = 64

UserRoleValue = Literal["admin", "user", "librarian"]


class UserBase(BaseModel):
    email: str = Field(description="Foydalanuvchi elektron pochtasi")
    username: str = Field(min_length=3, max_length=100, description="Noyob foydalanuvchi nomi")
    full_name: str | None = Field(default=None, max_length=255, description="Foydalanuvchi to'liq ismi")
    role: UserRoleValue = Field(default="user", description="Foydalanuvchi roli (admin/user/librarian)")


class UserCreate(UserBase):
    password: str = Field(
        min_length=6,
        max_length=MAX_PASSWORD_CHARS,
        description="Foydalanuvchi maxfiy so'zi (6–64 belgi, bcrypt chegarasi)",
    )


class UserUpdate(BaseModel):
    """Xodim panelidan foydalanuvchini tahrirlash (PATCH /users/{id})."""

    email: str | None = Field(default=None, max_length=255, description="Yangi elektron pochta")
    username: str | None = Field(default=None, min_length=3, max_length=100, description="Yangi foydalanuvchi nomi")
    full_name: str | None = Field(default=None, max_length=255, description="Yangi to'liq ism")
    password: str | None = Field(
        default=None, min_length=6, max_length=MAX_PASSWORD_CHARS, description="Yangi maxfiy so'z"
    )
    role: UserRoleValue | None = Field(default=None, description="Yangi rol")
    is_active: bool | None = Field(default=None, description="Faollik holati")


class UserListResponse(BaseModel):
    items: list["UserResponse"]
    total: int
    skip: int
    limit: int


class UserResponse(UserBase):
    id: int = Field(description="Foydalanuvchi unikal ID raqami")
    is_active: bool = Field(description="Akkaunt faollik holati")
    created_at: datetime = Field(description="Ro'yxatdan o'tgan vaqt")

    model_config = ConfigDict(from_attributes=True)


UserListResponse.model_rebuild()
