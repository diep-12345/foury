from datetime import date, datetime, time, timedelta

from sqlalchemy import select, func
from sqlalchemy.orm import Session

from app.models.order import Order
from app.models.order_item import OrderItem
from app.models.order_status_history import OrderStatusHistory
from app.models.product import Product
from app.models.product_variant import ProductVariant
from app.models.product_image import ProductImage
from app.models.user import User
from app.models.category import Category
from app.models.return_request import ReturnRequest
from app.models.blog import Blog
from app.models.membership_tier import MembershipTier

def _bucket_expr(group_by: str, col):
    if group_by == "day":
        return func.date_trunc("day", col)
    if group_by == "year":
        return func.date_trunc("year", col)
    return func.date_trunc("month", col)


def _format_bucket(dt, group_by: str) -> tuple[str, str]:
    if dt is None:
        return "", ""
    if group_by == "day":
        return dt.strftime("%Y-%m-%d"), dt.strftime("%d/%m")
    if group_by == "year":
        y = dt.strftime("%Y")
        return y, y
    return dt.strftime("%Y-%m"), dt.strftime("%m/%Y")


def get_admin_dashboard(
    db: Session,
    date_from: date | None = None,
    date_to: date | None = None,
    group_by: str = "month",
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
    primary_img_subq = (
        select(
            ProductImage.product_id.label("product_id"),
            ProductImage.image_url.label("image_url"),
            func.row_number()
            .over(
                partition_by=ProductImage.product_id,
                order_by=[ProductImage.is_primary.desc(), ProductImage.image_id.asc()],
            )
            .label("rn"),
        )
        .subquery()
    )
    thumb_subq = (
        select(primary_img_subq.c.product_id, primary_img_subq.c.image_url)
        .where(primary_img_subq.c.rn == 1)
        .subquery()
    )

    top_products_statement = (
        select(
            Product.product_id.label("product_id"),
            OrderItem.product_name.label("product_name"),
            Category.name.label("category_name"),
            thumb_subq.c.image_url.label("thumbnail_url"),
            func.sum(OrderItem.quantity).label("quantity"),
            func.sum(OrderItem.unit_price * OrderItem.quantity).label("revenue"),
        )
        .join(Order, Order.order_id == OrderItem.order_id)
        .join(delivered_subquery, delivered_subquery.c.order_id == Order.order_id)
        .outerjoin(ProductVariant, ProductVariant.variant_id == OrderItem.variant_id)
        .outerjoin(Product, Product.product_id == ProductVariant.product_id)
        .outerjoin(Category, Category.category_id == Product.category_id)
        .outerjoin(thumb_subq, thumb_subq.c.product_id == Product.product_id)
        .where(*filters)
        .group_by(
            Product.product_id,
            OrderItem.product_name,
            Category.name,
            thumb_subq.c.image_url,
        )
        .order_by(func.sum(OrderItem.quantity).desc(), OrderItem.product_name.asc())
        .limit(10)
    )

    top_products = [
        {
            "product_id": row.product_id,
            "product_name": row.product_name,
            "category_name": row.category_name,
            "thumbnail_url": row.thumbnail_url,
            "quantity": int(row.quantity or 0),
            "revenue": row.revenue or 0,
        }
        for row in db.execute(top_products_statement)
    ]


    total_orders = db.scalar(select(func.count(Order.order_id))) or 0
    pending_orders = db.scalar(
        select(func.count(Order.order_id)).where(Order.status == "pending")
    ) or 0
    total_products = db.scalar(select(func.count(Product.product_id))) or 0
    active_products = db.scalar(
        select(func.count(Product.product_id)).where(Product.status == "active")
    ) or 0
    total_users = db.scalar(select(func.count(User.user_id))) or 0
    customer_count = db.scalar(
        select(func.count(User.user_id)).where(User.role == "user")
    ) or 0
    admin_count = db.scalar(
        select(func.count(User.user_id)).where(User.role == "admin")
    ) or 0
    vip_users = db.scalar(
        select(func.count(User.user_id))
        .join(MembershipTier, MembershipTier.tier_id == User.tier_id)
        .where(MembershipTier.tier_level >= 3)
    ) or 0
    pending_returns = db.scalar(
        select(func.count(ReturnRequest.return_id)).where(
            ReturnRequest.status == "pending"
        )
    ) or 0
    pending_blogs = db.scalar(
        select(func.count(Blog.blog_id)).where(Blog.status == "hidden")
    ) or 0
    low_stock_count = db.scalar(
        select(func.count(ProductVariant.variant_id)).where(
            ProductVariant.stock_quantity <= 5
        )
    ) or 0

    low_stock_products = [
        {
            "product_name": row.product_name,
            "variant_info": row.variant_info,
            "stock_quantity": row.stock_quantity,
        }
        for row in db.execute(
            select(
                Product.name.label("product_name"),
                (ProductVariant.size + " - " + ProductVariant.color).label(
                    "variant_info"
                ),
                ProductVariant.stock_quantity,
            )
            .join(Product, Product.product_id == ProductVariant.product_id)
            .where(ProductVariant.stock_quantity <= 5)
            .order_by(ProductVariant.stock_quantity.asc())
            .limit(10)
        )
    ]

    orders_by_status = [
        {"status": row.status, "count": row.count}
        for row in db.execute(
            select(Order.status, func.count(Order.order_id).label("count"))
            .group_by(Order.status)
            .order_by(Order.status)
        )
    ]

    category_stats = [
        {
            "category_id": row.category_id,
            "category_name": row.category_name,
            "product_count": row.product_count,
            "quantity_sold": row.quantity_sold or 0,
            "revenue": row.revenue or 0,
        }
        for row in db.execute(
            select(
                Category.category_id,
                Category.name.label("category_name"),
                func.count(func.distinct(Product.product_id)).label("product_count"),
                func.coalesce(func.sum(OrderItem.quantity), 0).label(
                    "quantity_sold"
                ),
                func.coalesce(
                    func.sum(OrderItem.unit_price * OrderItem.quantity),
                    0,
                ).label("revenue"),
            )
            .outerjoin(Product, Product.category_id == Category.category_id)
            .outerjoin(
                ProductVariant,
                ProductVariant.product_id == Product.product_id,
            )
            .outerjoin(
                OrderItem,
                (OrderItem.variant_id == ProductVariant.variant_id)
                & (OrderItem.order_id.in_(
                    select(delivered_subquery.c.order_id)
                )),
            )
            .group_by(Category.category_id, Category.name)
            .order_by(Category.name)
        )
    ]

    available_years = [
        int(row[0])
        for row in db.execute(
            select(func.extract("year", Order.created_at))
            .distinct()
            .order_by(func.extract("year", Order.created_at).desc())
        )
    ]
    bucket = _bucket_expr(group_by, delivered_subquery.c.delivered_at)
    series_statement = (
        select(
            bucket.label("bucket"),
            func.coalesce(func.sum(Order.total_amount), 0).label("revenue"),
            func.count(Order.order_id).label("delivered_count"),
        )
        .join(delivered_subquery, delivered_subquery.c.order_id == Order.order_id)
        .where(*filters)
        .group_by(bucket)
        .order_by(bucket.asc())
    )
    time_series = []
    for row in db.execute(series_statement):
        period, label = _format_bucket(row.bucket, group_by)
        time_series.append({
            "period": period,
            "label": label,
            "revenue": row.revenue,
            "order_count": int(row.delivered_count or 0),
            "delivered_count": int(row.delivered_count or 0),
        })

    return {
        "revenue": revenue,
        "order_count": order_count,
        "total_orders_count": total_orders,
        "delivered_orders_count": order_count,
        "pending_orders_count": pending_orders,
        "total_products_count": total_products,
        "active_products_count": active_products,
        "inactive_products_count": total_products - active_products,
        "total_users_count": total_users,
        "customer_count": customer_count,
        "admin_count": admin_count,
        "vip_users_count": vip_users,
        "pending_returns_count": pending_returns,
        "pending_blogs_count": pending_blogs,
        "low_stock_count": low_stock_count,
        "low_stock_products": low_stock_products,
        "orders_by_status": orders_by_status,
        "category_stats": category_stats,
        "available_years": available_years,
        "time_series": time_series,
        "top_products": top_products
    }