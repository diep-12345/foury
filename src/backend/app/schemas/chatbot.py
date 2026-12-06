
from datetime import datetime

from pydantic import BaseModel, Field, ConfigDict


class ChatSessionCreate(BaseModel):
    title: str | None = Field(default=None, max_length=255)


class ChatSessionResponse(BaseModel):
    session_id: int
    created_at: datetime
    session_token: str | None = None


class ChatMessageCreate(BaseModel):
    message: str = Field(min_length=1, max_length=2000)


class ChatMessageItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    message_id: int
    role: str
    content: str
    created_at: datetime


class ChatHistoryResponse(BaseModel):
    items: list[ChatMessageItem]
    total: int
    page: int
    limit: int


class ChatProductResponse(BaseModel):
    product_id: int
    name: str
    price: float
    image_url: str | None = None


class ChatMessageResponse(BaseModel):
    message_id: int
    reply: str
    products: list[ChatProductResponse] = Field(default_factory=list)


class SizeRecommendationRequest(BaseModel):
    product_id: int
    height: float = Field(gt=100, le=230)
    weight: float = Field(gt=25, le=250)
    body_shape: str | None = Field(default=None, max_length=100)
    preferred_fit: str | None = Field(default=None, max_length=100)


class SizeRecommendationResponse(BaseModel):
    recommended_size: str
    explanation: str
    confidence: float = Field(ge=0, le=1)
