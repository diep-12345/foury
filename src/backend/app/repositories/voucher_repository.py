from datetime import datetime, timezone
from sqlalchemy.orm import Session

from app.models.voucher import Voucher
from app.models.membership_tier import MembershipTier
from app.models.user_voucher import UserVoucher


def get_eligible_vouchers_for_tier(
    db: Session,
    tier_id: int
):
    tier = (
        db.query(MembershipTier)
        .filter(MembershipTier.tier_id == tier_id)
        .first()
    )

    if not tier:
        return []

    now = datetime.now(timezone.utc)

    return (
        db.query(Voucher)
        .outerjoin(
            MembershipTier,
            Voucher.min_tier_id == MembershipTier.tier_id
        )
        .filter(
            Voucher.is_active.is_(True),
            Voucher.start_at <= now,
            Voucher.end_at > now,
            (
                Voucher.min_tier_id.is_(None)
                | (MembershipTier.tier_level <= tier.tier_level)
            ),
            (
                Voucher.usage_limit.is_(None)
                | (Voucher.used_count < Voucher.usage_limit)
            )
        )
        .all()
    )


def assign_vouchers_to_user(
    db: Session,
    user_id: int,
    vouchers: list[Voucher]
):
    assigned_count = 0

    for voucher in vouchers:
        existing = (
            db.query(UserVoucher)
            .filter(
                UserVoucher.user_id == user_id,
                UserVoucher.voucher_id == voucher.voucher_id
            )
            .first()
        )

        if existing:
            continue

        db.add(
            UserVoucher(
                user_id=user_id,
                voucher_id=voucher.voucher_id,
                status="available"
            )
        )

        assigned_count += 1

    return assigned_count