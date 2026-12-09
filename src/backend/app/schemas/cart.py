from decimal import Decimal

from pydantic import BaseModel, Field, ConfigDict


class CartItemCreate(BaseModel):
    variant_id: int = Field(gt=0)
    quantity: int = Field(gt=0)


class CartItemUpdate(BaseModel):
    quantity: int = Field(gt=0)


class CartItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    cart_item_id: int
    variant_id: int
    product_id: int
    product_name: str
    size: str
    color: str
    sku: str
    quantity: int
    stock_quantity: int
    unit_price: Decimal
    line_total: Decimal


class CartResponse(BaseModel):
    cart_id: int
    items: list[CartItemResponse]
    subtotal: Decimal
    total_items: int