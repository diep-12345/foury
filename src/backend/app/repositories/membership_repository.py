
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.models.user import User
from app.models.order import Order
from app.models.order_status_history import OrderStatusHistory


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


def get_user_membership_stats(
    db: Session,
    user_id: int,
    now: datetime | None = None
):
    """
    Tính tổng chi tiêu và số đơn giao thành công
    trong năm dương lịch trước đó theo giờ Việt Nam.

    Không tính phí vận chuyển.
    """
    now = to_vietnam_time(now)

    previous_year = now.year - 1

    year_start = datetime(
        previous_year, 1, 1,
        tzinfo=VN_TZ
    )

    year_end = datetime(
        now.year, 1, 1,
        tzinfo=VN_TZ
    )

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
            OrderStatusHistory.created_at >= year_start,
            OrderStatusHistory.created_at < year_end
        )
        .distinct()
        .subquery()
    )

    spent, completed_orders = (
        db.query(
            func.coalesce(
                func.sum(
                    Order.total_amount
                    - func.coalesce(Order.shipping_fee, 0)
                ),
                0
            ),
            func.count(Order.order_id)
        )
        .join(
            delivered_orders,
            delivered_orders.c.order_id == Order.order_id
        )
        .filter(
            Order.user_id == user_id
        )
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
            OrderStatusHistory.created_at >= year_start,
            OrderStatusHistory.created_at < year_end
        )
        .scalar()
    )

    return {
        "total_spent": spent,
        "completed_orders_count": completed_orders,
        "last_delivered_order_at": last_delivered_at
    }

def get_user_current_year_stats(
    db: Session,
    user_id: int,
    now: datetime | None = None
):
    """
    Tính chi tiêu và số đơn giao thành công trong năm hiện tại.
    Múi giờ Việt Nam UTC+7, không tính phí vận chuyển.
    """
    now = to_vietnam_time(now)

    year_start = datetime(
        now.year, 1, 1,
        tzinfo=VN_TZ
    )

    next_year_start = datetime(
        now.year + 1, 1, 1,
        tzinfo=VN_TZ
    )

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
            OrderStatusHistory.created_at >= year_start,
            OrderStatusHistory.created_at < next_year_start
        )
        .distinct()
        .subquery()
    )

    spent, completed_orders = (
        db.query(
            func.coalesce(
                func.sum(
                    Order.total_amount
                    - func.coalesce(Order.shipping_fee, 0)
                ),
                0
            ),
            func.count(Order.order_id)
        )
        .join(
            delivered_orders,
            delivered_orders.c.order_id == Order.order_id
        )
        .filter(Order.user_id == user_id)
        .one()
    )

    return {
        "total_spent": spent,
        "completed_orders_count": completed_orders
    }
