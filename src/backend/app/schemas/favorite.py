from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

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
    product_ids: list[int] = Field(
        min_length=1,
        max_length=100,
    )

    @field_validator("product_ids")
    @classmethod
    def validate_product_ids(cls, value):
        if any(product_id < 1 or product_id > 2147483647 for product_id in value):
            raise ValueError(
                "product_ids chỉ nhận ID sản phẩm trong khoảng INT32"
            )
        return list(dict.fromkeys(value))
