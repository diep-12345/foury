
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.models.user import User
from app.models.order import Order
from app.models.order_status_history import OrderStatusHistory
from app.models.refund import Refund
from app.models.return_request import ReturnRequest
from app.models.membership_tier import MembershipTier


def get_membership_tier(db: Session, tier_id: int):
    return db.query(MembershipTier).filter(
        MembershipTier.tier_id == tier_id
    ).first()


def create_membership_tier(db: Session, data: dict):
    tier = MembershipTier(**data)
    db.add(tier)
    db.commit()
    db.refresh(tier)
    return tier


def update_membership_tier(db: Session, tier: MembershipTier, data: dict):
    for key, value in data.items():
        setattr(tier, key, value)
    db.commit()
    db.refresh(tier)
    return tier


def delete_membership_tier(db: Session, tier: MembershipTier):
    db.delete(tier)
    db.commit()


VN_TZ = timezone(timedelta(hours=7))


def to_vietnam_time(now: datetime | None = None) -> datetime:
    """Chuẩn hóa thời gian về múi giờ Việt Nam."""
    now = now or datetime.now(VN_TZ)

    if now.tzinfo is None:
        return now.replace(tzinfo=VN_TZ)

    return now.astimezone(VN_TZ)


def get_users_due_for_review(
    db: Session,
    now: datetime | None = None
):
    """
    Lấy user chưa được xét hạng trong năm hiện tại.

    Mỗi user chỉ được xét một lần trong mỗi năm.
    """
    now = to_vietnam_time(now)

    year_start = datetime(
        now.year, 1, 1,
        tzinfo=VN_TZ
    )

    return (
        db.query(User)
        .filter(
            User.tier_id.isnot(None),
            or_(
                User.last_tier_reviewed_at.is_(None),
                User.last_tier_reviewed_at < year_start
            )
        )
        .order_by(User.user_id.asc())
        .with_for_update()
        .all()
    )


def _get_period_stats(
    db: Session,
    user_id: int,
    period_start: datetime,
    period_end: datetime
):
    """
    Tính chi tiêu và số đơn giao thành công của user trong [period_start, period_end).

    - Chỉ tính đơn đang ở trạng thái delivered (đơn đã trả toàn bộ -> returned nên bị loại).
    - Không tính phí vận chuyển.
    - Trừ số tiền đã hoàn của các yêu cầu hoàn hàng một phần.
    """
    delivered_orders = (
        db.query(
            OrderStatusHistory.order_id.label("order_id")
        )
        .join(
            Order,
            Order.order_id == OrderStatusHistory.order_id
        )
        .filter(
            Order.user_id == user_id,
            Order.status == "delivered",
            OrderStatusHistory.new_status == "delivered",
            OrderStatusHistory.created_at >= period_start,
            OrderStatusHistory.created_at < period_end
        )
        .distinct()
        .subquery()
    )

    refunded = (
        db.query(
            ReturnRequest.order_id.label("order_id"),
            func.sum(Refund.amount).label("amount")
        )
        .join(
            Refund,
            Refund.return_id == ReturnRequest.return_id
        )
        .filter(Refund.refund_status == "refunded")
        .group_by(ReturnRequest.order_id)
        .subquery()
    )

    spent, completed_orders = (
        db.query(
            func.coalesce(
                func.sum(
                    Order.total_amount
                    - func.coalesce(refunded.c.amount, 0)
                ),
                0
            ),
            func.count(Order.order_id)
        )
        .join(
            delivered_orders,
            delivered_orders.c.order_id == Order.order_id
        )
        .outerjoin(
            refunded,
            refunded.c.order_id == Order.order_id
        )
        .filter(Order.user_id == user_id)
        .one()
    )

    last_delivered_at = (
        db.query(func.max(OrderStatusHistory.created_at))
        .join(
            Order,
            Order.order_id == OrderStatusHistory.order_id
        )
        .filter(
            Order.user_id == user_id,
            Order.status == "delivered",
            OrderStatusHistory.new_status == "delivered",
            OrderStatusHistory.created_at >= period_start,
            OrderStatusHistory.created_at < period_end
        )
        .scalar()
    )

    return {
        "total_spent": spent,
        "completed_orders_count": completed_orders,
        "last_delivered_order_at": last_delivered_at
    }


def get_user_membership_stats(
    db: Session,
    user_id: int,
    now: datetime | None = None
):
    """Số liệu của năm dương lịch TRƯỚC (giờ Việt Nam), dùng để xét hạng."""
    now = to_vietnam_time(now)

    return _get_period_stats(
        db,
        user_id,
        datetime(now.year - 1, 1, 1, tzinfo=VN_TZ),
        datetime(now.year, 1, 1, tzinfo=VN_TZ)
    )


def get_user_current_year_stats(
    db: Session,
    user_id: int,
    now: datetime | None = None
):
    """Số liệu của năm dương lịch HIỆN TẠI (giờ Việt Nam), dùng để hiển thị tiến độ."""
    now = to_vietnam_time(now)

    return _get_period_stats(
        db,
        user_id,
        datetime(now.year, 1, 1, tzinfo=VN_TZ),
        datetime(now.year + 1, 1, 1, tzinfo=VN_TZ)
    )
