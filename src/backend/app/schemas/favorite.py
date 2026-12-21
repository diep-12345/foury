from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.schemas.product import ProductResponse


class FavoriteStatusResponse(BaseModel):
    product_id: int
    is_favorite: bool
    favorited_at: datetime | None = None


class FavoriteItemResponse(BaseModel):
    favorite_id: int
    created_at: datetime
    product: ProductResponse

    model_config = ConfigDict(from_attributes=True)


class FavoriteListResponse(BaseModel):
    items: list[FavoriteItemResponse]
    total: int
    page: int
    limit: int


class ViewRecordedResponse(BaseModel):
    recorded: bool
