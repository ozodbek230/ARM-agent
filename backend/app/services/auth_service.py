# [Fayl maqsadi: Autentifikatsiya va foydalanuvchi yaratish biznes mantiqi (Service)]
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.config import settings
from backend.app.core.exceptions import (
    BadRequestError,
    ConflictError,
    ForbiddenError,
    UnauthorizedError,
)
from backend.app.core.security import (
    PasswordTooLongError,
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

    @staticmethod
    def _hash_password_safely(password: str) -> str:
        """bcrypt chegarasidan uzun parolni 422/400 xatoga aylantirish."""
        try:
            return hash_password(password)
        except PasswordTooLongError as exc:
            raise BadRequestError(detail=str(exc))

    async def _create_user(
        self,
        db: AsyncSession,
        *,
        email: str,
        username: str,
        full_name: str | None,
        password: str,
    ) -> User:
        """Foydalanuvchi yaratish (parallel so'rovlarda IntegrityError -> 409)."""
        user = User(
            email=email,
            username=username,
            full_name=full_name,
            hashed_password=self._hash_password_safely(password),
            role=UserRole.USER,
            is_active=True,
        )
        db.add(user)
        try:
            await db.commit()
        except IntegrityError:
            # Bir xil username/email bilan parallel so'rov: DB unikal cheklovi ishga tushdi.
            await db.rollback()
            raise ConflictError(
                detail="Bunday email yoki username allaqachon ro'yxatdan o'tgan"
            )
        await db.refresh(user)
        return user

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

        # _create_user ham IntegrityError ni ushlaydi: tekshiruvdan keyingi parallel
        # so'rov yuborilsa 500 emas, 409 qaytadi.
        user = await self._create_user(
            db,
            email=email,
            username=username,
            full_name=(login_data.full_name or login_value).strip(),
            password=login_data.password,
        )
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
        email = user_in.email.strip()
        username = user_in.username.strip()
        existing = await db.execute(
            select(User).where(
                or_(
                    User.email == email,
                    User.username == username,
                )
            )
        )
        if existing.scalar_one_or_none():
            raise ConflictError(
                detail="Bunday email yoki username allaqachon ro'yxatdan o'tgan"
            )

        return await self._create_user(
            db,
            email=email,
            username=username,
            full_name=user_in.full_name.strip() if user_in.full_name else None,
            password=user_in.password,
        )


auth_service = AuthService()
