
from datetime import datetime

from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime

class ReviewCreate(BaseModel):
    order_item_id: int = Field(gt=0)
    rating: int = Field(ge=1, le=5)
    content: str | None = Field(default=None, max_length=2000)
    image_urls: list[str] = Field(default_factory=list, max_length=5)


class ReviewUpdate(BaseModel):
    rating: int | None = Field(default=None, ge=1, le=5)
    content: str | None = Field(default=None, max_length=2000)


class ReviewImageUpload(BaseModel):
    image_urls: list[str] = Field(min_length=1, max_length=5)


class ReviewImageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    image_id: int
    image_url: str


class ReviewResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    review_id: int
    user_id: int
    user_name: str
    product_id: int
    order_item_id: int
    rating: int
    content: str | None
    status: str
    created_at: datetime | None = None
    images: list[ReviewImageResponse]


class ReviewListResponse(BaseModel):
    items: list[ReviewResponse]
    total: int
    average_rating: float


class PendingReviewItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    order_item_id: int
    order_id: int
    product_id: int
    product_name: str
    variant_info: str
    image_url: str | None
    quantity: int


class PendingReviewListResponse(BaseModel):
    items: list[PendingReviewItemResponse]
    total: int