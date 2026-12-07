from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.user_address import UserAddress
from app.repositories import address_repository as repo


def get_my_addresses(db: Session, user_id: int):
    addresses = repo.get_addresses_by_user(db, user_id)

    return {
        "items": addresses,
        "total": len(addresses)
    }


def get_my_address(db: Session, user_id: int, address_id: int):
    address = repo.get_address_by_id(db, address_id, user_id)

    if not address:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy địa chỉ giao hàng"
        )

    return address


def create_my_address(db: Session, user_id: int, data):
    try:
        # Khóa các địa chỉ hiện tại của người dùng
        addresses = repo.get_addresses_for_update(db, user_id)

        # Địa chỉ đầu tiên tự động trở thành mặc định
        is_default = data.is_default or len(addresses) == 0

        if is_default:
            repo.unset_default_addresses(db, user_id)

        address = UserAddress(
            user_id=user_id,
            receiver_name=data.receiver_name,
            receiver_phone=data.receiver_phone,
            province=data.province,
            district=data.district,
            ward=data.ward,
            street_address=data.street_address,
            is_default=is_default
        )

        repo.create_address(db, address)

        db.commit()
        db.refresh(address)

        return address

    except Exception:
        db.rollback()
        raise


def update_my_address(
    db: Session,
    user_id: int,
    address_id: int,
    data
):
    try:
        addresses = repo.get_addresses_for_update(db, user_id)

        address = next(
            (item for item in addresses if item.address_id == address_id),
            None
        )

        if not address:
            raise HTTPException(
                status_code=404,
                detail="Không tìm thấy địa chỉ giao hàng"
            )

        changes = data.model_dump(exclude_unset=True)

        if not changes:
            raise HTTPException(
                status_code=422,
                detail="Bạn chưa cung cấp thông tin cần cập nhật"
            )

        new_default = changes.pop("is_default", None)

        repo.update_address_fields(address, changes)

        if new_default is True:
            repo.unset_default_addresses(db, user_id)
            repo.set_default_address(address)

        elif new_default is False and address.is_default:
            other_addresses = [
                item for item in addresses
                if item.address_id != address_id
            ]

            if other_addresses:
                address.is_default = False
                other_addresses[0].is_default = True

        db.commit()
        db.refresh(address)

        return address

    except Exception:
        db.rollback()
        raise


def delete_my_address(
    db: Session,
    user_id: int,
    address_id: int
):
    try:
        addresses = repo.get_addresses_for_update(db, user_id)

        address = next(
            (item for item in addresses if item.address_id == address_id),
            None
        )

        if not address:
            raise HTTPException(
                status_code=404,
                detail="Không tìm thấy địa chỉ giao hàng"
            )

        was_default = address.is_default

        repo.delete_address(db, address)
        db.flush()

        # Nếu xóa địa chỉ mặc định thì chọn địa chỉ còn lại
        if was_default:
            remaining_addresses = [
                item for item in addresses
                if item.address_id != address_id
            ]

            if remaining_addresses:
                remaining_addresses[0].is_default = True

        db.commit()

        return {"message": "Xóa địa chỉ thành công"}

    except Exception:
        db.rollback()
        raise


def set_my_default_address(
    db: Session,
    user_id: int,
    address_id: int
):
    try:
        addresses = repo.get_addresses_for_update(db, user_id)

        address = next(
            (item for item in addresses if item.address_id == address_id),
            None
        )

        if not address:
            raise HTTPException(
                status_code=404,
                detail="Không tìm thấy địa chỉ giao hàng"
            )

        repo.unset_default_addresses(db, user_id)
        repo.set_default_address(address)

        db.commit()

        return {
            "message": "Đã cập nhật địa chỉ mặc định",
            "address_id": address.address_id,
            "is_default": True
        }

    except Exception:
        db.rollback()
        raise