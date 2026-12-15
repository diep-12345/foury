from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AdminLogItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    log_id: int
    admin_id: int
    action: str
    target_table: str | None
    target_id: int | None
    created_at: datetime


class AdminLogListResponse(BaseModel):
    items: list[AdminLogItemResponse]
    total: int
    page: int
    limit: int