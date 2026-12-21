from typing import Literal
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class VoucherBase(BaseModel):
    code: str = Field(min_length=1, max_length=50)
    title: str | None = Field(default=None, max_length=150)
    description: str | None = None

    discount_type: Literal["percent", "fixed"]
    discount_value: Decimal = Field(gt=0)
    min_order_amount: Decimal = Field(default=Decimal("0"), ge=0)
    max_discount_amount: Decimal | None = Field(default=None, gt=0)

    usage_limit: int | None = Field(default=None, gt=0)
    per_user_limit: int = Field(default=1, gt=0)

    min_tier_id: int | None = None

    start_at: datetime
    end_at: datetime
    is_active: bool = True

    @model_validator(mode="after")
    def validate_voucher(self):
        if self.discount_type not in ("percent", "fixed"):
            raise ValueError("discount_type phải là percent hoặc fixed")

        if self.discount_type == "percent" and self.discount_value > 100:
            raise ValueError("Voucher phần trăm không được vượt quá 100")

        if self.end_at <= self.start_at:
            raise ValueError("end_at phải sau start_at")

        return self


class VoucherCreate(VoucherBase):
    pass


class VoucherUpdate(BaseModel):
    code: str | None = Field(default=None, min_length=1, max_length=50)
    title: str | None = Field(default=None, max_length=150)
    description: str | None = None

    discount_type: Literal["percent", "fixed"] | None = None
    discount_value: Decimal | None = Field(default=None, gt=0)
    min_order_amount: Decimal | None = Field(default=None, ge=0)
    max_discount_amount: Decimal | None = Field(default=None, gt=0)

    usage_limit: int | None = Field(default=None, gt=0)
    per_user_limit: int | None = Field(default=None, gt=0)

    min_tier_id: int | None = None

    start_at: datetime | None = None
    end_at: datetime | None = None
    is_active: bool | None = None


class VoucherResponse(VoucherBase):
    model_config = ConfigDict(from_attributes=True)

    voucher_id: int
    used_count: int
    created_at: datetime


class VoucherSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    voucher_id: int
    code: str
    title: str | None = None
    description: str | None = None
    discount_type: str
    discount_value: Decimal
    min_order_amount: Decimal
    max_discount_amount: Decimal | None = None
    start_at: datetime
    end_at: datetime
