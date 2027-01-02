
from typing import Literal
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, AliasPath, StrictInt


# =========================
# REQUEST SCHEMAS
# =========================

class OrderItemCreate(BaseModel):
    variant_id: int = Field(gt=0)
    quantity: int = Field(gt=0, le=100)


class CheckoutRequest(BaseModel):
    address_id: int = Field(gt=0)
    delivery_phone: str = Field(min_length=9, max_length=20)
    items: list[OrderItemCreate] = Field(min_length=1)
    user_voucher_id: StrictInt | None = Field(default=None, gt=0)


class OrderCreate(CheckoutRequest):
    note: str | None = Field(default=None, max_length=1000)
    payment_method: Literal["COD"] = "COD"


class OrderCancelRequest(BaseModel):
    reason: str = Field(min_length=1, max_length=500)


class OrderAdminStatusUpdate(BaseModel):
    status: Literal[
        "pending",
        "confirmed",
        "shipping",
        "delivered",
        "cancelled",
        "returned"
    ]
    note: str | None = Field(default=None, max_length=500)


# =========================
# ORDER ITEM SCHEMAS
# =========================

class CheckoutItemResponse(BaseModel):
    variant_id: int
    product_name: str
    variant_info: str
    image_url: str | None = None
    quantity: int
    unit_price: Decimal
    subtotal: Decimal


class OrderItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    order_item_id: int
    variant_id: int | None
    product_id: int | None = Field(default=None, validation_alias=AliasPath('variant', 'product_id'))
    product_name: str
    variant_info: str
    image_url: str | None = None
    quantity: int
    unit_price: Decimal

# =========================
# CHECKOUT RESPONSE
# =========================

class CheckoutResponse(BaseModel):
    items: list[CheckoutItemResponse]
    subtotal: Decimal
    discount_amount: Decimal = Decimal("0")
    voucher_code: str | None = None
    voucher_title: str | None = None
    total: Decimal
    payment_method: str


# =========================
# ORDER STATUS HISTORY
# =========================

class OrderStatusHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    history_id: int
    old_status: str | None
    new_status: str
    changed_by: int | None
    note: str | None
    created_at: datetime


class OrderStatusHistoryListResponse(BaseModel):
    items: list[OrderStatusHistoryResponse]


# =========================
# ORDER DETAIL RESPONSE
# =========================

class OrderDetailResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    order_id: int
    user_id: int
    shipping_name: str
    shipping_phone: str
    shipping_address: str
    total_amount: Decimal

    voucher_code: str | None = Field(
        default=None,
        validation_alias=AliasPath("voucher", "code")
    )
    voucher_title: str | None = Field(
        default=None,
        validation_alias=AliasPath("voucher", "title")
    )

    discount_amount: Decimal
    payment_method: str
    payment_status: str
    status: str
    note: str | None
    created_at: datetime
    updated_at: datetime

    items: list[OrderItemResponse]
    status_history: list[OrderStatusHistoryResponse]


# =========================
# ORDER LIST RESPONSE
# =========================

class OrderListItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    order_id: int
    total_amount: Decimal

    voucher_code: str | None = Field(
        default=None,
        validation_alias=AliasPath("voucher", "code")
    )
    voucher_title: str | None = Field(
        default=None,
        validation_alias=AliasPath("voucher", "title")
    )

    discount_amount: Decimal
    payment_method: str
    payment_status: str
    status: str
    created_at: datetime

    items: list[OrderItemResponse]


class OrderListResponse(BaseModel):
    items: list[OrderListItemResponse]
    total: int
    page: int
    limit: int


# =========================
# ORDER CREATED RESPONSE
# =========================

class OrderCreatedResponse(BaseModel):
    order_id: int
    status: str
    subtotal: Decimal
    discount_amount: Decimal
    voucher_code: str | None = None
    voucher_title: str | None = None
    total: Decimal
    payment_status: str


# =========================
# ORDER CANCEL RESPONSE
# =========================

class OrderCancelResponse(BaseModel):
    order_id: int
    status: str


# =========================
# ADMIN ORDER RESPONSE
# =========================

class OrderAdminStatusResponse(BaseModel):
    order_id: int
    status: str