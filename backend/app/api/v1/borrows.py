# [Fayl maqsadi: Ijara va bron REST API endpointlari]
from typing import Annotated
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.dependencies import (
    check_role,
    get_current_user,
    get_db,
)
from backend.app.models.user import User
from backend.app.schemas.borrow import (
    BorrowCreate,
    BorrowListResponse,
    BorrowResponse,
    ExtendRequest,
    ReservationCreate,
    ReservationListResponse,
    ReservationResponse,
    ReturnRequest,
    StatsResponse,
)
from backend.app.schemas.common import MessageResponse
from backend.app.schemas.user import UserListResponse, UserResponse, UserUpdate
from backend.app.services.borrow_service import borrow_service

router = APIRouter()


@router.post(
    "",
    response_model=BorrowResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Kitob olish (Borrow)",
    description="Foydalanuvchi tizimdan kitob ijaraga oladi. Kitob 'available' holatida bo'lishi shart.",
)
async def borrow_book(
    borrow_in: BorrowCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> BorrowResponse:
    return await borrow_service.borrow_book(db, current_user.id, borrow_in)


@router.post(
    "/return",
    response_model=BorrowResponse,
    status_code=status.HTTP_200_OK,
    summary="Kitob qaytarish (Return)",
    description="Foydalanuvchi ijaraga olgan kitobini qaytaradi. borrow_id yoki book_id orqali.",
)
async def return_book(
    return_in: ReturnRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> BorrowResponse:
    return await borrow_service.return_book(db, current_user, return_in)


@router.get(
    "/my",
    response_model=BorrowListResponse,
    status_code=status.HTTP_200_OK,
    summary="Mening kitoblarim",
    description="Joriy foydalanuvchining barcha faol va qaytarilgan ijaralari.",
)
async def get_my_borrows(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> BorrowListResponse:
    return await borrow_service.get_my_borrows(db, current_user.id)


@router.get(
    "/all",
    response_model=BorrowListResponse,
    status_code=status.HTTP_200_OK,
    summary="Barcha ijaralar (Admin/Librarian)",
    description="Tizimdagi barcha ijara yozuvlari, sahifalash bilan.",
    dependencies=[Depends(check_role(["admin", "librarian"]))],
)
async def get_all_borrows(
    db: Annotated[AsyncSession, Depends(get_db)],
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
) -> BorrowListResponse:
    return await borrow_service.get_all_borrows(db, skip, limit)


@router.get(
    "/stats",
    response_model=StatsResponse,
    status_code=status.HTTP_200_OK,
    summary="Kutubxona statistikasi (Admin/Librarian)",
    description="Foydalanuvchilar, kitoblar, ijaralar va bronlar bo'yicha umumiy ko'rsatkichlar.",
    dependencies=[Depends(check_role(["admin", "librarian"]))],
)
async def get_stats(
    db: Annotated[AsyncSession, Depends(get_db)],
) -> StatsResponse:
    return await borrow_service.get_stats(db)


@router.post(
    "/extend",
    response_model=BorrowResponse,
    status_code=status.HTTP_200_OK,
    summary="Ijara muddatini uzaytirish",
    description="Foydalanuvchi o'z ijarasini, admin va librarian istalgan ijarani uzaytira oladi.",
)
async def extend_loan(
    extend_in: ExtendRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> BorrowResponse:
    return await borrow_service.extend_loan(db, current_user, extend_in)


@router.get(
    "/overdue",
    response_model=BorrowListResponse,
    status_code=status.HTTP_200_OK,
    summary="Muddati o'tgan kitoblar (Admin/Librarian)",
    description="Muddati o'tgan va qaytarilmagan barcha ijaralar ro'yxati.",
    dependencies=[Depends(check_role(["admin", "librarian"]))],
)
async def get_overdue_borrows(
    db: Annotated[AsyncSession, Depends(get_db)],
) -> BorrowListResponse:
    return await borrow_service.get_overdue_borrows(db)


@router.post(
    "/reservations",
    response_model=ReservationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Kitobga navbatga yozilish (Reserve)",
    description="Band kitob uchun foydalanuvchi navbatga yoziladi. Maksimal 3 ta odam.",
)
async def reserve_book(
    reserve_in: ReservationCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> ReservationResponse:
    return await borrow_service.reserve_book(db, current_user.id, reserve_in)


@router.get(
    "/reservations/my",
    response_model=ReservationListResponse,
    status_code=status.HTTP_200_OK,
    summary="Mening bronlarim",
    description="Joriy foydalanuvchining barcha bron yozuvlari.",
)
async def get_my_reservations(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> ReservationListResponse:
    return await borrow_service.get_my_reservations(db, current_user.id)


@router.get(
    "/reservations/all",
    response_model=ReservationListResponse,
    status_code=status.HTTP_200_OK,
    summary="Barcha bronlar (Admin/Librarian)",
    dependencies=[Depends(check_role(["admin", "librarian"]))],
)
async def get_all_reservations(
    db: Annotated[AsyncSession, Depends(get_db)],
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
) -> ReservationListResponse:
    return await borrow_service.get_all_reservations(db, skip, limit)


@router.get(
    "/users/all",
    response_model=UserListResponse,
    status_code=status.HTTP_200_OK,
    summary="Barcha foydalanuvchilar (Admin/Librarian)",
    description="Sahifalash va ixtiyoriy qidiruv (ism, username, email) bilan.",
    dependencies=[Depends(check_role(["admin", "librarian"]))],
)
async def get_all_users(
    db: Annotated[AsyncSession, Depends(get_db)],
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    q: str | None = Query(None, max_length=100, description="Ism, username yoki email bo'yicha qidiruv"),
) -> UserListResponse:
    users, total = await borrow_service.get_all_users(db, skip, limit, q)
    return UserListResponse(items=users, total=total, skip=skip, limit=limit)


@router.patch(
    "/users/{user_id}",
    response_model=UserResponse,
    status_code=status.HTTP_200_OK,
    summary="Foydalanuvchini tahrirlash (Admin)",
    description="Rol o'zgartirish, faolsizlantirish yoki profil ma'lumotlarini yangilash.",
    dependencies=[Depends(check_role(["admin"]))],
)
async def update_user(
    user_id: int,
    user_in: UserUpdate,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_admin: Annotated[User, Depends(check_role(["admin"]))],
) -> UserResponse:
    return await borrow_service.update_user(db, user_id, user_in, current_admin)


@router.delete(
    "/reservations/{reservation_id}",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
    summary="Bronni bekor qilish (Cancel Reservation)",
    description="Foydalanuvchi o'z bronini bekor qiladi. Admin va Librarian ham bekor qila oladi.",
)
async def cancel_reservation(
    reservation_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> MessageResponse:
    return await borrow_service.cancel_reservation(db, current_user, reservation_id)
