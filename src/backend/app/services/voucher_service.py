
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.voucher import Voucher
from app.models.membership_tier import MembershipTier
from app.models.user import User
from app.schemas.voucher import VoucherCreate, VoucherUpdate
from app.repositories import voucher_repository as repo
from app.models.user_voucher import UserVoucher

# =========================
# VOUCHER CRUD
# =========================

def get_all_vouchers(db: Session):
    return repo.get_all_vouchers(db)


def get_voucher_by_id(db: Session, voucher_id: int):
    return repo.get_voucher_by_id(db, voucher_id)


def create_voucher(db: Session, data: VoucherCreate):
    existing = repo.get_voucher_by_code(db, data.code)

    if existing:
        raise HTTPException(
            400,
            "Mã voucher đã tồn tại."
        )

    if data.per_user_limit != 1:
        raise HTTPException(
            422,
            "Hiện tại mỗi người dùng chỉ được sử dụng voucher một lần."
        )

    if data.min_tier_id is not None:
        tier = db.get(MembershipTier, data.min_tier_id)

        if not tier:
            raise HTTPException(
                404,
                "Không tìm thấy hạng thành viên."
            )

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
    voucher = repo.get_voucher_by_id(db, voucher_id)

    if not voucher:
        raise HTTPException(
            404,
            "Không tìm thấy voucher."
        )

    update_data = data.model_dump(exclude_unset=True)

    if "code" in update_data:
        existing = repo.get_voucher_by_code_excluding_id(
            db,
            update_data["code"],
            voucher_id
        )

        if existing:
            raise HTTPException(
                400,
                "Mã voucher đã tồn tại."
            )

    new_per_user_limit = update_data.get(
        "per_user_limit",
        voucher.per_user_limit
    )

    if new_per_user_limit != 1:
        raise HTTPException(
            422,
            "Hiện tại mỗi người dùng chỉ được sử dụng voucher một lần."
        )

    new_tier_id = update_data.get(
        "min_tier_id",
        voucher.min_tier_id
    )

    if new_tier_id is not None:
        tier = db.get(MembershipTier, new_tier_id)

        if not tier:
            raise HTTPException(
                404,
                "Không tìm thấy hạng thành viên."
            )

    merged_data = {
        column.name: getattr(voucher, column.name)
        for column in Voucher.__table__.columns
    }

    merged_data.update(update_data)

    merged_data.pop("voucher_id", None)
    merged_data.pop("used_count", None)
    merged_data.pop("created_at", None)

    # Kiểm tra dữ liệu sau khi cập nhật có hợp lệ không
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
    voucher = repo.get_voucher_by_id(db, voucher_id)

    if not voucher:
        raise HTTPException(
            404,
            "Không tìm thấy voucher."
        )

    # Không xóa voucher đã được cấp cho người dùng
    if repo.has_user_vouchers(db, voucher_id):
        raise HTTPException(
            409,
            detail=(
                "Voucher đã được cấp cho người dùng nên không thể xóa. "
                "Hãy chuyển trạng thái hoạt động thành không hoạt động."
            )
        )

    try:
        db.delete(voucher)
        db.commit()

        return {
            "message": "Xóa voucher thành công."
        }

    except Exception:
        db.rollback()
        raise


# =========================
# USER VOUCHER
# =========================

def get_user_vouchers(db: Session, user_id: int):
    return repo.get_user_vouchers(db, user_id)


# =========================
# VALIDATE USER VOUCHER
# =========================

def validate_user_voucher(
    db: Session,
    user_id: int,
    user_voucher_id: int,
    subtotal: Decimal,
    lock: bool = False
):
    # 1. Kiểm tra voucher đã được cấp cho người dùng
    user_voucher = repo.get_user_voucher(
        db=db,
        user_id=user_id,
        user_voucher_id=user_voucher_id,
        lock=lock
    )

    if not user_voucher:
        raise HTTPException(
            404,
            "Voucher không tồn tại hoặc không thuộc tài khoản của bạn."
        )

    if user_voucher.status != "available":
        raise HTTPException(
            409,
            "Voucher này không còn khả dụng."
        )

    # 2. Lấy voucher gốc
    if lock:
        voucher = repo.get_voucher_by_id_for_update(
            db,
            user_voucher.voucher_id
        )
    else:
        voucher = repo.get_voucher_by_id(
            db,
            user_voucher.voucher_id
        )

    if not voucher:
        raise HTTPException(
            404,
            "Không tìm thấy thông tin voucher."
        )

    # 3. Kiểm tra trạng thái và thời hạn
    if not voucher.is_active:
        raise HTTPException(
            409,
            "Voucher hiện không hoạt động."
        )

    now = datetime.now(timezone.utc)

    if now < voucher.start_at or now > voucher.end_at:
        raise HTTPException(
            409,
            "Voucher chưa có hiệu lực hoặc đã hết hạn."
        )

    # 4. Kiểm tra tổng lượt sử dụng
    if (
        voucher.usage_limit is not None
        and voucher.used_count >= voucher.usage_limit
    ):
        raise HTTPException(
            409,
            "Voucher đã hết lượt sử dụng."
        )

    # 5. Kiểm tra lượt sử dụng của người dùng
    user_used_count = repo.count_user_voucher_uses(
        db,
        user_id,
        voucher.voucher_id
    )

    if user_used_count >= voucher.per_user_limit:
        raise HTTPException(
            409,
            "Bạn đã sử dụng hết số lượt cho phép của voucher này."
        )

    # 6. Kiểm tra giá trị đơn hàng tối thiểu
    if subtotal < Decimal(voucher.min_order_amount):
        raise HTTPException(
            422,
            detail=(
                f"Đơn hàng phải đạt tối thiểu "
                f"{voucher.min_order_amount} để sử dụng voucher."
            )
        )

    # 7. Kiểm tra hạng thành viên
    if voucher.min_tier_id is not None:
        user = db.get(User, user_id)

        if not user or user.tier_id is None:
            raise HTTPException(
                403,
                "Bạn chưa có hạng thành viên phù hợp để sử dụng voucher."
            )

        required_tier = db.get(
            MembershipTier,
            voucher.min_tier_id
        )

        current_tier = db.get(
            MembershipTier,
            user.tier_id
        )

        if not required_tier or not current_tier:
            raise HTTPException(
                409,
                "Không thể xác định hạng thành viên."
            )

        if current_tier.tier_level < required_tier.tier_level:
            raise HTTPException(
                403,
                detail=(
                    f"Voucher yêu cầu hạng "
                    f"{required_tier.name} trở lên."
                )
            )

    # 8. Tính tiền giảm
    if voucher.discount_type == "percent":
        discount_amount = (
            subtotal
            * Decimal(voucher.discount_value)
            / Decimal("100")
        )
    else:
        discount_amount = Decimal(voucher.discount_value)

    if voucher.max_discount_amount is not None:
        discount_amount = min(
            discount_amount,
            Decimal(voucher.max_discount_amount)
        )

    discount_amount = min(
        discount_amount,
        subtotal
    )

    return {
        "user_voucher": user_voucher,
        "voucher": voucher,
        "discount_amount": discount_amount
    }


def restore_user_voucher_for_order(
    db: Session,
    order
):
    if order.voucher_id is None:
        return False

    # 1. Tìm voucher người dùng đã sử dụng cho đơn hàng
    user_voucher = repo.get_used_user_voucher_by_order(
        db=db,
        order_id=order.order_id,
        user_id=order.user_id,
        voucher_id=order.voucher_id,
        lock=True
    )

    if not user_voucher:
        return False

    # 2. Khóa voucher gốc để cập nhật lượt sử dụng
    voucher = repo.get_voucher_by_id_for_update(
        db,
        order.voucher_id
    )

    # 3. Khôi phục voucher người dùng
    user_voucher.status = "available"
    user_voucher.used_at = None
    user_voucher.order_id = None

    # 4. Giảm tổng lượt sử dụng
    if voucher and voucher.used_count > 0:
        voucher.used_count -= 1

    return True

def get_voucher_users(db: Session, voucher_id: int):
    voucher = repo.get_voucher_by_id(db, voucher_id)
    if not voucher:
        raise HTTPException(404, "Không tìm thấy voucher.")

    rows = (
        db.query(UserVoucher, User, MembershipTier)
        .join(User, User.user_id == UserVoucher.user_id)
        .outerjoin(MembershipTier, MembershipTier.tier_id == User.tier_id)
        .filter(UserVoucher.voucher_id == voucher_id)
        .order_by(UserVoucher.user_voucher_id.desc())
        .all()
    )

    return [
        {
            "user_voucher_id": uv.user_voucher_id,
            "user_id": u.user_id,
            "full_name": u.full_name,
            "email": u.email,
            "tier_name": tier.name if tier else None,
            "status": uv.status,
            "used_at": uv.used_at,
            "order_id": uv.order_id,
        }
        for uv, u, tier in rows
    ]


def assign_voucher_to_users(
    db: Session,
    voucher_id: int,
    user_ids: list[int] | None = None,
    all_eligible_users: bool = False,
):
    voucher = repo.get_voucher_by_id(db, voucher_id)
    if not voucher:
        raise HTTPException(404, "Không tìm thấy voucher.")

    required_tier = (
        db.get(MembershipTier, voucher.min_tier_id)
        if voucher.min_tier_id is not None
        else None
    )

    if all_eligible_users:
        q = db.query(User).outerjoin(MembershipTier, MembershipTier.tier_id == User.tier_id)
        if required_tier is not None:
            q = q.filter(
                User.tier_id.isnot(None),
                MembershipTier.tier_level >= required_tier.tier_level,
            )
        candidates = q.all()
    else:
        ids = list(dict.fromkeys(user_ids or []))
        if not ids:
            raise HTTPException(422, "Vui lòng chọn ít nhất một người dùng.")
        candidates = db.query(User).filter(User.user_id.in_(ids)).all()
        if required_tier is not None:
            for u in candidates:
                user_tier = db.get(MembershipTier, u.tier_id) if u.tier_id else None
                if not user_tier or user_tier.tier_level < required_tier.tier_level:
                    raise HTTPException(
                        403,
                        f"Người dùng #{u.user_id} chưa đạt hạng {required_tier.name} trở lên.",
                    )

    existing_user_ids = {
        row[0]
        for row in db.query(UserVoucher.user_id)
        .filter(UserVoucher.voucher_id == voucher_id)
        .all()
    }

    created_count = 0
    for u in candidates:
        if u.user_id in existing_user_ids:
            continue
        db.add(
            UserVoucher(
                user_id=u.user_id,
                voucher_id=voucher_id,
                status="available",
            )
        )
        created_count += 1

    try:
        db.commit()
        return {
            "voucher_id": voucher_id,
            "assigned_count": created_count,
            "skipped_count": len(candidates) - created_count,
        }
    except Exception:
        db.rollback()
        raise