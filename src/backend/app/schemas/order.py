
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field, ConfigDict


# Sản phẩm khách muốn đặt
class OrderItemCreate(BaseModel):
    variant_id: int = Field(gt=0)
    quantity: int = Field(gt=0, le=100)


# Dữ liệu dùng chung khi checkout và tạo đơn
class OrderCreate(BaseModel):
    address_id: int = Field(gt=0)
    delivery_phone: str = Field(min_length=9, max_length=20)
    items: list[OrderItemCreate] = Field(min_length=1)
    note: str | None = Field(default=None, max_length=1000)
    payment_method: str = "COD"


# Kiểm tra trước khi đặt hàng
class CheckoutRequest(BaseModel):
    address_id: int = Field(gt=0)
    delivery_phone: str = Field(min_length=9, max_length=20)
    items: list[OrderItemCreate] = Field(min_length=1)


class CheckoutItemResponse(BaseModel):
    variant_id: int
    product_name: str
    variant_info: str
    quantity: int
    unit_price: Decimal
    subtotal: Decimal


class CheckoutResponse(BaseModel):
    items: list[CheckoutItemResponse]
    subtotal: Decimal
    shipping_fee: Decimal
    total: Decimal
    payment_method: str


# Hủy đơn
class OrderCancelRequest(BaseModel):
    reason: str = Field(min_length=1, max_length=500)


# Cập nhật trạng thái đơn hàng
class OrderStatusUpdate(BaseModel):
    status: str
    note: str | None = Field(default=None, max_length=500)


# Thông tin sản phẩm trong đơn hàng
class OrderItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    order_item_id: int
    variant_id: int | None
    product_name: str
    variant_info: str
    quantity: int
    unit_price: Decimal


# Thông tin lịch sử trạng thái
class OrderStatusHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    history_id: int
    old_status: str | None
    new_status: str
    changed_by: int | None
    note: str | None
    created_at: datetime


# Chi tiết đơn hàng
class OrderDetailResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    order_id: int
    user_id: int
    shipping_name: str
    shipping_phone: str
    shipping_address: str
    total_amount: Decimal
    shipping_fee: Decimal
    payment_method: str
    payment_status: str
    status: str
    note: str | None
    created_at: datetime
    items: list[OrderItemResponse]
    status_history: list[OrderStatusHistoryResponse]


# Thông tin tóm tắt trong danh sách đơn hàng
class OrderListItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    order_id: int
    total_amount: Decimal
    shipping_fee: Decimal
    payment_method: str
    payment_status: str
    status: str
    created_at: datetime


class OrderListResponse(BaseModel):
    items: list[OrderListItemResponse]
    total: int
    page: int
    limit: int


class OrderCreatedResponse(BaseModel):
    order_id: int
    status: str
    total: Decimal
    payment_status: str


class OrderCancelResponse(BaseModel):
    order_id: int
    status: str


class OrderStatusHistoryListResponse(BaseModel):
    items: list[OrderStatusHistoryResponse]
