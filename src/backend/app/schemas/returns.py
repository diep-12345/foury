
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
)
from typing_extensions import Annotated


# =====================================================
# COMMON
# =====================================================

NonEmptyString = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1)
]


# =====================================================
# 1. BANK ACCOUNT
# =====================================================

class BankAccountInput(BaseModel):
    bank_name: NonEmptyString | None = None
    bank_account_number: NonEmptyString | None = None
    bank_account_name: NonEmptyString | None = None


# =====================================================
# 2. CREATE RETURN REQUEST
# =====================================================

class ReturnItemCreate(BaseModel):
    order_item_id: int = Field(gt=0)
    quantity: int = Field(gt=0)


class ReturnCreate(BaseModel):
    items: list[ReturnItemCreate] = Field(min_length=1)
    reason: NonEmptyString
    description: str | None = None
    image_urls: list[NonEmptyString] = Field(
        default_factory=list,
        max_length=5
    )
    return_method: Literal["pickup"] = "pickup"
    bank_account: BankAccountInput | None = None

class ReturnCreateResponse(BaseModel):
    return_id: int
    status: str

class ReturnImageUploadRequest(BaseModel):
    image_urls: list[NonEmptyString] = Field(
        min_length=1,
        max_length=5
    )
# =====================================================
# 3. UPLOAD RETURN IMAGES
# =====================================================

class ReturnImageResponse(BaseModel):
    image_id: int
    image_url: str
    uploaded_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ReturnImageUploadResponse(BaseModel):
    image_urls: list[str]


# =====================================================
# 4. RETURN ITEM RESPONSE
# =====================================================

class ReturnItemResponse(BaseModel):
    return_item_id: int
    order_item_id: int
    product_name: str | None = None
    variant_info: str | None = None
    quantity: int
    unit_price: Decimal

    model_config = ConfigDict(from_attributes=True)


# =====================================================
# 5. RETURN REQUEST RESPONSE
# =====================================================

class ReturnRequestResponse(BaseModel):
    return_id: int
    order_id: int
    reason: str
    description: str | None = None
    return_method: str
    status: str
    processing_status: str
    refund_status: str
    decision_reason: str | None = None

    bank_name: str | None = None
    bank_account_number: str | None = None
    bank_account_name: str | None = None

    decided_by: int | None = None
    decided_at: datetime | None = None
    created_at: datetime

    customer_name: str | None = None
    customer_phone: str | None = None
    item_count: int = 0
    refund_amount: Decimal | None = None
    
    model_config = ConfigDict(from_attributes=True)


# =====================================================
# 6. RETURN STATUS HISTORY
# =====================================================

class ReturnStatusHistoryResponse(BaseModel):
    history_id: int
    status_type: str
    old_status: str | None = None
    new_status: str
    changed_by: int | None = None
    note: str | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# =====================================================
# 7. RETURN LIST
# =====================================================

class ReturnListResponse(BaseModel):
    items: list[ReturnRequestResponse]
    total: int
    page: int
    limit: int


# =====================================================
# 8. RETURN DETAIL
# =====================================================

class ReturnDetailResponse(BaseModel):
    return_request: ReturnRequestResponse
    items: list[ReturnItemResponse]
    images: list[ReturnImageResponse] = Field(default_factory=list)
    status_history: list[ReturnStatusHistoryResponse]


# =====================================================
# 9. ADMIN - APPROVE / REJECT
# =====================================================

class ReturnDecisionRequest(BaseModel):
    decision: Literal["approved", "rejected"]
    reason: NonEmptyString | None = None


class ReturnDecisionResponse(BaseModel):
    return_id: int
    status: str


# =====================================================
# 10. ADMIN - UPDATE PROCESSING STATUS
# =====================================================

class ReturnProcessingStatusRequest(BaseModel):
    status: Literal[
        "awaiting_pickup",
        "picked_up",
        "received",
        "inspecting",
        "completed",
    ]
    note: str | None = None


class ReturnProcessingStatusResponse(BaseModel):
    return_id: int
    status: str


# =====================================================
# 11. ADMIN - RECORD REFUND
# =====================================================

class RefundCreateRequest(BaseModel):
    amount: Decimal = Field(gt=0)
    method: NonEmptyString
    reference: str | None = None
    note: str | None = None


class RefundCreateResponse(BaseModel):
    refund_id: int
    return_id: int
    amount: Decimal
    method: str
    reference: str | None = None
    note: str | None = None
    refund_status: str
    processed_by: int | None = None
    refunded_at: datetime