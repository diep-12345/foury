from pydantic import BaseModel

from app.schemas.product import ProductResponse


class ScoreBreakdown(BaseModel):
    personal: float
    content: float
    popularity: float


class RecommendationItem(BaseModel):
    product: ProductResponse
    score: float
    reason: str
    scores: ScoreBreakdown


class RecommendationListResponse(BaseModel):
    items: list[RecommendationItem]
    total: int
    page: int
    limit: int
    # True nếu người dùng chưa có dữ liệu hành vi (chỉ dùng độ phổ biến)
    cold_start: bool
