
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class MembershipTierResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    tier_id: int
    code: str
    name: str
    tier_level: int
    min_spent: Decimal
    min_orders: int
    description: str | None = None


class MembershipTierCreate(BaseModel):
    code: str = Field(min_length=1, max_length=20)
    name: str = Field(min_length=1, max_length=50)
    tier_level: int = Field(ge=1)
    min_spent: Decimal = Field(ge=0)
    min_orders: int = Field(ge=0)
    description: str | None = None


class MembershipTierUpdate(BaseModel):
    code: str | None = Field(default=None, min_length=1, max_length=20)
    name: str | None = Field(default=None, min_length=1, max_length=50)
    tier_level: int | None = Field(default=None, ge=1)
    min_spent: Decimal | None = Field(default=None, ge=0)
    min_orders: int | None = Field(default=None, ge=0)
    description: str | None = None


class MembershipOverviewResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    current_tier: MembershipTierResponse
    next_tier: MembershipTierResponse | None = None

    total_spent: Decimal
    completed_orders_count: int

    remaining_spent: Decimal
    remaining_orders: int

    progress_spent_percent: float
    progress_orders_percent: float
