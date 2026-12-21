
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.security import get_current_user
from app.schemas.user import UserResponse, UserUpdate, PasswordChange
from app.schemas.membership import (
    MembershipTierResponse,
    MembershipOverviewResponse
)
from app.schemas.user_voucher import UserVoucherResponse
from app.services import membership_service, voucher_service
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


# 4. Xem danh sách hạng thành viên
@router.get(
    "/membership/tiers",
    response_model=list[MembershipTierResponse]
)
def get_membership_tiers_api(
    db: Session = Depends(get_db)
):
    return membership_service.get_membership_tiers(db)


# 5. Xem hạng và tiến độ của bản thân
@router.get(
    "/me/membership",
    response_model=MembershipOverviewResponse
)
def get_my_membership_api(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return membership_service.get_membership_overview(
        db,
        current_user.user_id
    )


# 6. Xem voucher của bản thân
@router.get(
    "/me/vouchers",
    response_model=list[UserVoucherResponse]
)
def get_my_vouchers_api(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return voucher_service.get_user_vouchers(
        db,
        current_user.user_id
    )
