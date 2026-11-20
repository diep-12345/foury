
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.security import get_current_user
from app.schemas.user import UserResponse, UserUpdate, PasswordChange

from app.services.user_service import (
    get_user_information,
    update_user_information,
    change_user_password
)


router = APIRouter(
    prefix="/api/users",
    tags=["Users"]
)


# 1. Xem thông tin cá nhân
@router.get("/me", response_model=UserResponse)
def get_my_information(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return get_user_information(db, current_user.user_id)


# 2. Cập nhật thông tin cá nhân
@router.put("/me", response_model=UserResponse)
def update_my_information(
    data: UserUpdate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return update_user_information(
        db,
        current_user.user_id,
        data
    )


# 3. Đổi mật khẩu
@router.put("/change-password")
def change_password(
    data: PasswordChange,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return change_user_password(
        db,
        current_user.user_id,
        data
    )
