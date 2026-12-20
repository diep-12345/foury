
from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.membership_tier import MembershipTier
from app.repositories import membership_repository as membership_repo


def review_membership_tiers(
    db: Session,
    now: datetime | None = None
):
    """
    Xét hạng thành viên theo năm dương lịch.

    Quy tắc:
    - Xét kết quả mua hàng của năm trước.
    - Chỉ xét một lần trong mỗi năm.
    - Đủ điều kiện hạng cao hơn: nâng lên hạng cao nhất đủ điều kiện.
    - Không đủ điều kiện giữ hạng: hạ đúng một bậc.
    - Đủ điều kiện giữ hạng: giữ nguyên.
    - Không thu hồi voucher đã cấp.
    """

    now = now or datetime.now(timezone.utc)

    try:
        tiers = (
            db.query(MembershipTier)
            .order_by(MembershipTier.tier_level.asc())
            .all()
        )

        if not tiers:
            raise HTTPException(
                status_code=500,
                detail="Chưa cấu hình hạng thành viên"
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

            user.total_spent = spent
            user.completed_orders_count = completed_orders
            user.last_delivered_order_at = stats[
                "last_delivered_order_at"
            ]

            # Tìm hạng cao nhất mà user đủ điều kiện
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

            if eligible_tier and (
                eligible_tier.tier_level > current_tier.tier_level
            ):
                # Nâng lên hạng cao nhất đủ điều kiện
                user.tier_id = eligible_tier.tier_id
                user.tier_updated_at = now
                upgraded_count += 1

            elif not (
                spent >= current_tier.min_spent
                and completed_orders >= current_tier.min_orders
            ):
                # Không đủ điều kiện giữ hạng: hạ đúng một bậc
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

            # Đánh dấu đã xét trong kỳ hiện tại
            user.last_tier_reviewed_at = now
            reviewed_count += 1

        db.commit()

        return {
            "message": "Xét hạng thành viên hoàn tất",
            "reviewed_year": now.year - 1,
            "reviewed_count": reviewed_count,
            "upgraded_count": upgraded_count,
            "downgraded_count": downgraded_count,
            "unchanged_count": unchanged_count
        }

    except Exception:
        db.rollback()
        raise
