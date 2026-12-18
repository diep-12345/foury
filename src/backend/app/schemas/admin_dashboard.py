from decimal import Decimal

from pydantic import BaseModel


class AdminTopProductResponse(BaseModel):
    product_name: str
    quantity: int
    revenue: Decimal


class AdminDashboardResponse(BaseModel):
    revenue: Decimal
    order_count: int
    top_products: list[AdminTopProductResponse]