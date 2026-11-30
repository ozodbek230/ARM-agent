# [Fayl maqsadi: Autentifikatsiya API endpointlari (/login, /refresh, /me, /register)]
from typing import Annotated
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.dependencies import get_current_user, get_db
from backend.app.models.user import User
from backend.app.schemas.auth import HemisLoginRequest, LoginRequest, RefreshRequest, TokenResponse
from backend.app.schemas.user import UserCreate, UserResponse
from backend.app.services.auth_service import auth_service

router = APIRouter()


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Tizimga kirish va tokenlar olish",
    description="Username yoki email hamda parol orqali autentifikatsiya qilinadi.",
)
async def login(
    login_data: LoginRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> TokenResponse:
    """Foydalanuvchi tizimga kirishi va access/refresh token olishi."""
    return await auth_service.authenticate(db, login_data)


@router.post(
    "/hemis-login",
    response_model=TokenResponse,
    summary="HEMIS login va parol orqali kirish",
    description=(
        "Kutubxona foydalanuvchisi HEMIS logini va paroli bilan kiradi. "
        "Birinchi marta kirganda foydalanuvchi avtomatik ro'yxatdan o'tkaziladi."
    ),
)
async def hemis_login(
    login_data: HemisLoginRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> TokenResponse:
    """HEMIS credentiallari orqali autentifikatsiya (demo rejimida)."""
    return await auth_service.hemis_login(db, login_data)


@router.post(
    "/refresh",
    response_model=TokenResponse,
    summary="Access tokenni yangilash",
    description="Yaroqli refresh token orqali yangi juftlikdagi tokenlarni olish.",
)
async def refresh_token(
    refresh_data: RefreshRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> TokenResponse:
    """Yangi access va refresh token yaratish."""
    return await auth_service.refresh(db, refresh_data)


@router.get(
    "/me",
    response_model=UserResponse,
    summary="Joriy foydalanuvchi profilini olish",
    description="Yuborilgan JWT Bearer token orqali tizimga kirgan foydalanuvchi ma'lumotlarini qaytaradi.",
)
async def get_me(
    current_user: Annotated[User, Depends(get_current_user)],
) -> UserResponse:
    """Joriy tizimga kirgan foydalanuvchi profilini qaytarish."""
    return current_user


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Yangi foydalanuvchini ro'yxatdan o'tkazish",
    description="Yangi talaba yoki kitobxon profilini yaratadi.",
)
async def register(
    user_in: UserCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> UserResponse:
    """Yangi foydalanuvchi yaratish."""
    return await auth_service.register(db, user_in)
