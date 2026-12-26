from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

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


class InteractionIntentRequest(BaseModel):
    interaction_type: str = Field(pattern="^(search|category)$")
    product_ids: list[int] = Field(min_length=1, max_length=100)
