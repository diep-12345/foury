from sqlalchemy import select, func
from sqlalchemy.orm import Session

from app.models.order import Order
from app.models.product import Product
from app.models.product_variant import ProductVariant
from app.models.user import User
from app.models.return_request import ReturnRequest
from app.models.blog import Blog
from app.models.membership_tier import MembershipTier


def get_admin_dashboard(
    db: Session,
):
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
            "product_id": row.product_id,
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
        "total_orders_count": total_orders,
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
    }