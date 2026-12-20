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

    return (
        db.query(Voucher)
        .join(
            MembershipTier,
            Voucher.min_tier_id == MembershipTier.tier_id
        )
        .filter(
            MembershipTier.tier_level <= tier.tier_level,
            Voucher.is_active.is_(True)
        )
        .all()
    )


def assign_vouchers_to_user(
    db: Session,
    user_id: int,
    vouchers: list[Voucher]
):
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

        user_voucher = UserVoucher(
            user_id=user_id,
            voucher_id=voucher.voucher_id,
            status="available"
        )

        db.add(user_voucher)