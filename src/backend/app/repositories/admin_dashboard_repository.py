from datetime import date, datetime, time, timedelta

from sqlalchemy import select, func, literal
from sqlalchemy.orm import Session

from app.models.order import Order
from app.models.order_item import OrderItem
from app.models.order_status_history import OrderStatusHistory


def get_admin_dashboard(
    db: Session,
    date_from: date | None = None,
    date_to: date | None = None
):
    # Lấy thời điểm giao hàng thành công đầu tiên của mỗi đơn
    delivered_subquery = (
        select(
            OrderStatusHistory.order_id.label("order_id"),
            func.min(OrderStatusHistory.created_at).label("delivered_at")
        )
        .where(OrderStatusHistory.new_status == "delivered")
        .group_by(OrderStatusHistory.order_id)
        .subquery()
    )

    # Điều kiện lọc theo thời điểm giao hàng
    filters = [
        Order.status == "delivered"
    ]

    if date_from is not None:
        filters.append(
            delivered_subquery.c.delivered_at
            >= datetime.combine(date_from, time.min)
        )

    if date_to is not None:
        filters.append(
            delivered_subquery.c.delivered_at
            < datetime.combine(date_to + timedelta(days=1), time.min)
        )

    # Tổng doanh thu và số đơn đã giao
    summary_statement = (
        select(
            func.coalesce(func.sum(Order.total_amount), 0),
            func.count(Order.order_id)
        )
        .join(
            delivered_subquery,
            delivered_subquery.c.order_id == Order.order_id
        )
        .where(*filters)
    )

    summary = db.execute(summary_statement).one()

    revenue = summary[0]
    order_count = summary[1]

    # Top 10 sản phẩm bán chạy theo tổng số lượng
    top_products_statement = (
        select(
            OrderItem.product_name.label("product_name"),
            func.sum(OrderItem.quantity).label("quantity"),
            func.sum(
                OrderItem.unit_price * OrderItem.quantity
            ).label("revenue")
        )
        .join(Order, Order.order_id == OrderItem.order_id)
        .join(
            delivered_subquery,
            delivered_subquery.c.order_id == Order.order_id
        )
        .where(*filters)
        .group_by(OrderItem.product_name)
        .order_by(
            func.sum(OrderItem.quantity).desc(),
            OrderItem.product_name.asc()
        )
        .limit(10)
    )

    top_products = [
        {
            "product_name": row.product_name,
            "quantity": row.quantity,
            "revenue": row.revenue
        }
        for row in db.execute(top_products_statement)
    ]

    return {
        "revenue": revenue,
        "order_count": order_count,
        "top_products": top_products
    }