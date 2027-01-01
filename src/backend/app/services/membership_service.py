
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy.orm import Session
from app.models.user import User
from app.schemas.membership import (
    MembershipTierResponse,
    MembershipOverviewResponse
)
from app.models.membership_tier import MembershipTier
from app.repositories import membership_repository as membership_repo
from app.repositories import voucher_repository as voucher_repo
from app.repositories import membership_repository

VN_TZ = timezone(timedelta(hours=7))
RANK_ALIASES: dict[str, list[str]] = {
    "diamond": ["diamond", "kim cuong", "kim cương"],
    "gold": ["gold", "vang", "vàng", "vip"],
    "silver": ["silver", "bac", "bạc"],
    "bronze": ["bronze", "dong", "đồng", "regular"],
}



def get_membership_tiers(db: Session):
    return (
        db.query(MembershipTier)
        .order_by(MembershipTier.tier_level.asc())
        .all()
    )


def create_membership_tier(db: Session, data):
    payload = data.model_dump()
    existing = db.query(MembershipTier).filter(
        (MembershipTier.code == payload["code"])
        | (MembershipTier.name == payload["name"])
        | (MembershipTier.tier_level == payload["tier_level"])
    ).first()
    if existing:
        raise HTTPException(
            status_code=409,
            detail="Code, tên hoặc cấp hạng đã tồn tại",
        )
    return membership_repository.create_membership_tier(db, payload)


def update_membership_tier(db: Session, tier_id: int, data):
    tier = membership_repository.get_membership_tier(db, tier_id)
    if tier is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy hạng")

    payload = data.model_dump(exclude_unset=True)
    if not payload:
        raise HTTPException(
            status_code=422,
            detail="Bạn chưa cung cấp thông tin cần cập nhật",
        )

    code = payload.get("code", tier.code)
    name = payload.get("name", tier.name)
    level = payload.get("tier_level", tier.tier_level)
    existing = db.query(MembershipTier).filter(
        MembershipTier.tier_id != tier_id,
        (
            (MembershipTier.code == code)
            | (MembershipTier.name == name)
            | (MembershipTier.tier_level == level)
        ),
    ).first()
    if existing:
        raise HTTPException(
            status_code=409,
            detail="Code, tên hoặc cấp hạng đã tồn tại",
        )

    return membership_repository.update_membership_tier(db, tier, payload)


def delete_membership_tier(db: Session, tier_id: int):
    tier = membership_repository.get_membership_tier(db, tier_id)
    if tier is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy hạng")

    if tier.users:
        raise HTTPException(
            status_code=409,
            detail="Không thể xóa hạng đang được gán cho người dùng",
        )

    membership_repository.delete_membership_tier(db, tier)

def review_membership_tiers(
    db: Session,
    now: datetime | None = None
):
    """
    Xét hạng thành viên vào tháng 1 hằng năm,
    dựa trên kết quả mua hàng của năm trước.

    Quy tắc:
    - Đủ điều kiện hạng cao hơn: nâng lên hạng cao nhất đủ điều kiện.
    - Không đủ điều kiện giữ hạng: hạ đúng một bậc.
    - Đủ điều kiện giữ hạng: giữ nguyên.
    - Chỉ cấp voucher khi nâng hạng.
    - Không thu hồi voucher đã cấp khi user tụt hạng.
    - Mỗi user chỉ được xét một lần trong năm.
    """

    now = now or datetime.now(VN_TZ)

    if now.tzinfo is None:
        now = now.replace(tzinfo=VN_TZ)
    else:
        now = now.astimezone(VN_TZ)

    # Chỉ cho phép xét hạng trong tháng 1.
    # Nếu ngày 1 server bị tắt, vẫn có thể chạy bù trong tháng 1.
    if now.month != 1:
        raise HTTPException(
            status_code=400,
            detail="Chỉ được xét hạng thành viên trong tháng 1."
        )

    try:
        tiers = (
            db.query(MembershipTier)
            .order_by(MembershipTier.tier_level.asc())
            .all()
        )

        if not tiers:
            raise HTTPException(
                status_code=500,
                detail="Chưa cấu hình hạng thành viên."
            )

        tiers_by_id = {
            tier.tier_id: tier
            for tier in tiers
        }

        users = membership_repo.get_users_due_for_review(
            db,
            now
        )

        reviewed_count = 0
        upgraded_count = 0
        downgraded_count = 0
        unchanged_count = 0
        assigned_voucher_count = 0

        for user in users:
            current_tier = tiers_by_id.get(user.tier_id)

            if not current_tier:
                continue

            stats = membership_repo.get_user_membership_stats(
                db,
                user.user_id,
                now
            )

            spent = stats["total_spent"]
            completed_orders = stats["completed_orders_count"]

            # Cập nhật số liệu mua hàng của năm trước.
            user.total_spent = spent
            user.completed_orders_count = completed_orders
            user.last_delivered_order_at = stats[
                "last_delivered_order_at"
            ]

            # Tìm hạng cao nhất mà user đủ điều kiện.
            eligible_tier = next(
                (
                    tier
                    for tier in reversed(tiers)
                    if (
                        spent >= tier.min_spent
                        and completed_orders >= tier.min_orders
                    )
                ),
                None
            )

            promoted = False

            if (
                eligible_tier
                and eligible_tier.tier_level > current_tier.tier_level
            ):
                # Nâng lên hạng cao nhất đủ điều kiện.
                user.tier_id = eligible_tier.tier_id
                user.tier_updated_at = now

                promoted = True
                upgraded_count += 1

            elif not (
                spent >= current_tier.min_spent
                and completed_orders >= current_tier.min_orders
            ):
                # Không đủ điều kiện giữ hạng: chỉ hạ đúng một bậc.
                lower_tier = next(
                    (
                        tier
                        for tier in tiers
                        if tier.tier_level == current_tier.tier_level - 1
                    ),
                    None
                )

                if lower_tier:
                    user.tier_id = lower_tier.tier_id
                    user.tier_updated_at = now
                    downgraded_count += 1
                else:
                    unchanged_count += 1

            else:
                unchanged_count += 1

            # Chỉ cấp voucher khi user được nâng hạng.
            if promoted:
                vouchers = voucher_repo.get_eligible_vouchers_for_tier(
                    db,
                    user.tier_id
                )

                assigned_voucher_count += voucher_repo.assign_vouchers_to_user(
                    db,
                    user.user_id,
                    vouchers
                )

            # Đánh dấu user đã được xét trong năm hiện tại.
            user.last_tier_reviewed_at = now
            reviewed_count += 1

        db.commit()

        return {
            "message": "Xét hạng thành viên hoàn tất.",
            "reviewed_year": now.year - 1,
            "reviewed_count": reviewed_count,
            "upgraded_count": upgraded_count,
            "downgraded_count": downgraded_count,
            "unchanged_count": unchanged_count,
            "assigned_voucher_count": assigned_voucher_count
        }

    except Exception:
        db.rollback()
        raise


def get_membership_tiers(db: Session):
    return (
        db.query(MembershipTier)
        .order_by(MembershipTier.tier_level.asc())
        .all()
    )


def get_membership_overview(db: Session, user_id: int):
    user = (
        db.query(User)
        .filter(User.user_id == user_id)
        .first()
    )

    if not user:
        raise HTTPException(404, "Không tìm thấy tài khoản.")

    current_tier = (
        db.query(MembershipTier)
        .filter(MembershipTier.tier_id == user.tier_id)
        .first()
    )

    if not current_tier:
        raise HTTPException(
            404,
            "Tài khoản chưa được thiết lập hạng thành viên."
        )

    next_tier = (
        db.query(MembershipTier)
        .filter(
            MembershipTier.tier_level > current_tier.tier_level
        )
        .order_by(MembershipTier.tier_level.asc())
        .first()
    )

    stats = membership_repo.get_user_current_year_stats(
        db,
        user_id
    )

    spent = stats["total_spent"]
    completed_orders = stats["completed_orders_count"]

    if next_tier:
        remaining_spent = max(
            next_tier.min_spent - spent,
            0
        )
        remaining_orders = max(
            next_tier.min_orders - completed_orders,
            0
        )

        progress_spent = (
            float(spent / next_tier.min_spent * 100)
            if next_tier.min_spent > 0 else 100.0
        )

        progress_orders = (
            completed_orders / next_tier.min_orders * 100
            if next_tier.min_orders > 0 else 100.0
        )
    else:
        remaining_spent = 0
        remaining_orders = 0
        progress_spent = 100.0
        progress_orders = 100.0

    return {
        "current_tier": current_tier,
        "next_tier": next_tier,
        "total_spent": spent,
        "completed_orders_count": completed_orders,
        "remaining_spent": remaining_spent,
        "remaining_orders": remaining_orders,
        "progress_spent_percent": min(progress_spent, 100.0),
        "progress_orders_percent": min(progress_orders, 100.0)
    }