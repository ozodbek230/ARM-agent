# [Fayl maqsadi: Autentifikatsiya va foydalanuvchi yaratish biznes mantiqi (Service)]
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.config import settings
from backend.app.core.exceptions import (
    BadRequestError,
    ConflictError,
    ForbiddenError,
    UnauthorizedError,
)
from backend.app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from backend.app.models.user import User, UserRole
from backend.app.repositories.user_repo import user_repo
from backend.app.schemas.auth import (
    HemisLoginRequest,
    LoginRequest,
    RefreshRequest,
    TokenResponse,
)
from backend.app.schemas.user import UserCreate


class AuthService:
    """Autentifikatsiya qatlami: barcha DB va biznes mantiq shu yerda."""

    @staticmethod
    def issue_tokens(user: User) -> TokenResponse:
        """Foydalanuvchi uchun access va refresh tokenlar juftligini yaratish."""
        return TokenResponse(
            access_token=create_access_token(
                data={"sub": str(user.id), "role": user.role}
            ),
            refresh_token=create_refresh_token(data={"sub": str(user.id)}),
            token_type="bearer",
        )

    async def authenticate(self, db: AsyncSession, login_data: LoginRequest) -> TokenResponse:
        """Username yoki email va parol orqali tizimga kirish."""
        value = login_data.username.strip()
        user = await user_repo.get_by_username_or_email(db, value)
        if not user or not verify_password(login_data.password, user.hashed_password):
            raise UnauthorizedError(detail="Login yoki parol noto'g'ri")
        if not user.is_active:
            raise ForbiddenError(detail="Foydalanuvchi akkaunti faolsizlantirilgan")
        return self.issue_tokens(user)

    async def hemis_login(
        self, db: AsyncSession, login_data: HemisLoginRequest
    ) -> TokenResponse:
        """HEMIS login/parol orqali kirish (demo auto-register bilan)."""
        login_value = login_data.login.strip()
        if not login_value:
            raise BadRequestError(detail="HEMIS login bo'sh bo'lishi mumkin emas")

        user = await user_repo.get_by_username_or_email(db, login_value)
        if user is not None:
            if not verify_password(login_data.password, user.hashed_password):
                raise UnauthorizedError(detail="HEMIS login yoki parol noto'g'ri")
            if not user.is_active:
                raise ForbiddenError(detail="Foydalanuvchi akkaunti faolsizlantirilgan")
            return self.issue_tokens(user)

        if not settings.HEMIS_AUTO_REGISTER:
            raise UnauthorizedError(detail="HEMIS foydalanuvchisi topilmadi")

        username = login_value.lower()
        email = (
            login_value.lower()
            if "@" in login_value
            else f"{login_value.lower()}@{settings.HEMIS_EMAIL_DOMAIN}"
        )
        existing = await db.execute(
            select(User).where(
                or_(User.username == username, User.email == email)
            )
        )
        if existing.scalar_one_or_none():
            raise ConflictError(detail="Bu HEMIS login allaqachon band")

        user = User(
            email=email,
            username=username,
            full_name=(login_data.full_name or login_value).strip(),
            hashed_password=hash_password(login_data.password),
            role=UserRole.USER,
            is_active=True,
        )
        user = await user_repo.create(db, user)
        return self.issue_tokens(user)

    async def refresh(self, db: AsyncSession, refresh_data: RefreshRequest) -> TokenResponse:
        """Refresh token orqali yangi token juftligi."""
        try:
            payload = decode_token(refresh_data.refresh_token)
        except Exception:
            raise UnauthorizedError(detail="Refresh token yaroqsiz yoki muddati o'tgan")

        if payload.get("type") != "refresh":
            raise UnauthorizedError(detail="Faqat refresh token qabul qilinadi")

        user_id_str = payload.get("sub")
        if not user_id_str:
            raise UnauthorizedError(detail="Token ma'lumotlari yaroqsiz")
        try:
            user_id = int(user_id_str)
        except (ValueError, TypeError):
            raise UnauthorizedError(detail="Token identifikatori noto'g'ri formatda")

        user = await user_repo.get_by_id(db, user_id)
        if not user:
            raise UnauthorizedError(detail="Foydalanuvchi tizimda topilmadi")
        if not user.is_active:
            raise ForbiddenError(detail="Foydalanuvchi akkaunti faolsizlantirilgan")
        return self.issue_tokens(user)

    async def register(self, db: AsyncSession, user_in: UserCreate) -> User:
        """Yangi foydalanuvchi yaratish."""
        existing = await db.execute(
            select(User).where(
                or_(
                    User.email == user_in.email.strip(),
                    User.username == user_in.username.strip(),
                )
            )
        )
        if existing.scalar_one_or_none():
            raise ConflictError(
                detail="Bunday email yoki username allaqachon ro'yxatdan o'tgan"
            )

        new_user = User(
            email=user_in.email.strip(),
            username=user_in.username.strip(),
            full_name=user_in.full_name.strip() if user_in.full_name else None,
            hashed_password=hash_password(user_in.password),
            role=UserRole.USER,
            is_active=True,
        )
        return await user_repo.create(db, new_user)


auth_service = AuthService()
