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