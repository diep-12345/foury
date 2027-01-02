from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.security import get_current_user

from app.schemas.address import (
    AddressCreate,
    AddressUpdate,
    AddressResponse,
    AddressListResponse,
    AddressDeleteResponse,
    AddressDefaultResponse
)

from app.services import address_service


router = APIRouter(
    prefix="/api/users/me/addresses",
    tags=["Addresses"]
)


# 1. Thêm địa chỉ giao hàng
@router.post("", response_model=AddressResponse, status_code=201)
def create_address(
    data: AddressCreate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return address_service.create_my_address(
        db,
        current_user.user_id,
        data
    )


# 2. Xem danh sách địa chỉ
@router.get("", response_model=AddressListResponse)
def get_addresses(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return address_service.get_my_addresses(
        db,
        current_user.user_id
    )


# 3. Xem chi tiết địa chỉ
@router.get("/{address_id}", response_model=AddressResponse)
def get_address(
    address_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return address_service.get_my_address(
        db,
        current_user.user_id,
        address_id
    )


# 4. Cập nhật địa chỉ
@router.put("/{address_id}", response_model=AddressResponse)
def update_address(
    address_id: int,
    data: AddressUpdate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return address_service.update_my_address(
        db,
        current_user.user_id,
        address_id,
        data
    )


# 5. Xóa địa chỉ
@router.delete("/{address_id}", response_model=AddressDeleteResponse)
def delete_address(
    address_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return address_service.delete_my_address(
        db,
        current_user.user_id,
        address_id
    )


# 6. Đặt địa chỉ mặc định
@router.patch(
    "/{address_id}/default",
    response_model=AddressDefaultResponse
)
def set_default_address(
    address_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return address_service.set_my_default_address(
        db,
        current_user.user_id,
        address_id
    )