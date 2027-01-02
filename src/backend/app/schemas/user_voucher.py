
from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.schemas.voucher import VoucherSummaryResponse


class UserVoucherResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_voucher_id: int
    voucher_id: int
    status: str
    assigned_at: datetime
    used_at: datetime | None = None
    order_id: int | None = None

    voucher: VoucherSummaryResponse
