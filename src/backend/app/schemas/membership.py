
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict


class MembershipTierResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    tier_id: int
    code: str
    name: str
    tier_level: int
    min_spent: Decimal
    min_orders: int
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
