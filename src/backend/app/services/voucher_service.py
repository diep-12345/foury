
from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy.orm import Session, joinedload

from app.models.voucher import Voucher
from app.models.membership_tier import MembershipTier
from app.models.user_voucher import UserVoucher
from app.schemas.voucher import VoucherCreate, VoucherUpdate


def get_all_vouchers(db: Session):
    return (
        db.query(Voucher)
        .order_by(Voucher.created_at.desc())
        .all()
    )


def get_voucher_by_id(db: Session, voucher_id: int):
    return (
        db.query(Voucher)
        .filter(Voucher.voucher_id == voucher_id)
        .first()
    )


def create_voucher(db: Session, data: VoucherCreate):
    existing = (
        db.query(Voucher)
        .filter(Voucher.code == data.code)
        .first()
    )

    if existing:
        raise HTTPException(400, "Mã voucher đã tồn tại.")

    if data.min_tier_id is not None:
        tier = (
            db.query(MembershipTier)
            .filter(MembershipTier.tier_id == data.min_tier_id)
            .first()
        )
        if not tier:
            raise HTTPException(404, "Không tìm thấy hạng thành viên.")

    voucher = Voucher(**data.model_dump())

    try:
        db.add(voucher)
        db.commit()
        db.refresh(voucher)
        return voucher
    except Exception:
        db.rollback()
        raise


def update_voucher(
    db: Session,
    voucher_id: int,
    data: VoucherUpdate
):
    voucher = get_voucher_by_id(db, voucher_id)

    if not voucher:
        raise HTTPException(404, "Không tìm thấy voucher.")

    update_data = data.model_dump(exclude_unset=True)

    if "code" in update_data:
        existing = (
            db.query(Voucher)
            .filter(
                Voucher.code == update_data["code"],
                Voucher.voucher_id != voucher_id
            )
            .first()
        )
        if existing:
            raise HTTPException(400, "Mã voucher đã tồn tại.")

    new_tier_id = update_data.get("min_tier_id", voucher.min_tier_id)

    if new_tier_id is not None:
        tier = (
            db.query(MembershipTier)
            .filter(MembershipTier.tier_id == new_tier_id)
            .first()
        )
        if not tier:
            raise HTTPException(404, "Không tìm thấy hạng thành viên.")

    # Kiểm tra dữ liệu sau cập nhật để tránh cấu hình voucher không hợp lệ.
    merged_data = {
        column.name: getattr(voucher, column.name)
        for column in Voucher.__table__.columns
        if hasattr(voucher, column.name)
    }
    merged_data.update(update_data)

    # Không đưa các trường do hệ thống tự quản lý vào schema tạo.
    merged_data.pop("voucher_id", None)
    merged_data.pop("used_count", None)
    merged_data.pop("created_at", None)

    VoucherCreate.model_validate(merged_data)

    try:
        for key, value in update_data.items():
            setattr(voucher, key, value)

        db.commit()
        db.refresh(voucher)
        return voucher
    except Exception:
        db.rollback()
        raise


def delete_voucher(db: Session, voucher_id: int):
    voucher = get_voucher_by_id(db, voucher_id)

    if not voucher:
        raise HTTPException(404, "Không tìm thấy voucher.")

    try:
        db.delete(voucher)
        db.commit()
        return {"message": "Xóa voucher thành công."}
    except Exception:
        db.rollback()
        raise


def get_user_vouchers(db: Session, user_id: int):
    return (
        db.query(UserVoucher)
        .options(joinedload(UserVoucher.voucher))
        .filter(UserVoucher.user_id == user_id)
        .order_by(UserVoucher.assigned_at.desc())
        .all()
    )