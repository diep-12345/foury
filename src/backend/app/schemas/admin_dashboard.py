from decimal import Decimal

from pydantic import BaseModel


class AdminTopProductResponse(BaseModel):
    product_id: int | None = None
    product_name: str
    category_name: str | None = None
    thumbnail_url: str | None = None
    quantity: int
    revenue: Decimal


class AdminDashboardResponse(BaseModel):
    revenue: Decimal
    order_count: int
    total_orders_count: int
    delivered_orders_count: int
    pending_orders_count: int
    total_products_count: int
    active_products_count: int
    inactive_products_count: int
    total_users_count: int
    customer_count: int
    admin_count: int
    vip_users_count: int
    pending_returns_count: int
    pending_blogs_count: int
    low_stock_count: int
    low_stock_products: list[dict]
    orders_by_status: list[dict]
    category_stats: list[dict]
    available_years: list[int]
    time_series: list[dict]
    top_products: list[AdminTopProductResponse]