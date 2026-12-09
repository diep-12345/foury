
from fastapi import APIRouter, Depends, Header, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.security import get_optional_user
from app.schemas.chatbot import (
    ChatSessionCreate,
    ChatSessionResponse,
    ChatMessageCreate,
    ChatMessageResponse,
    ChatHistoryResponse,
    SizeRecommendationRequest,
    SizeRecommendationResponse
)
from app.services import chatbot_service


router = APIRouter(
    prefix="/chat",
    tags=["Chatbot"]
)


@router.post(
    "/sessions",
    response_model=ChatSessionResponse
)
def create_session(
    data: ChatSessionCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_optional_user)
):
    return chatbot_service.create_chat_session(
        db=db,
        current_user=current_user,
        title=data.title
    )


@router.post(
    "/sessions/{session_id}/messages",
    response_model=ChatMessageResponse
)
def send_message(
    session_id: int,
    data: ChatMessageCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_optional_user),
    session_token: str | None = Header(
        default=None,
        alias="X-Chat-Session-Token"
    )
):
    return chatbot_service.send_chat_message(
        db=db,
        session_id=session_id,
        message=data.message,
        current_user=current_user,
        session_token=session_token
    )


@router.get(
    "/sessions/{session_id}/messages",
    response_model=ChatHistoryResponse
)
def get_history(
    session_id: int,
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user=Depends(get_optional_user),
    session_token: str | None = Header(
        default=None,
        alias="X-Chat-Session-Token"
    )
):
    return chatbot_service.get_chat_history(
        db=db,
        session_id=session_id,
        current_user=current_user,
        session_token=session_token,
        page=page,
        limit=limit
    )


@router.post(
    "/size-recommendation",
    response_model=SizeRecommendationResponse
)
def size_recommendation(
    data: SizeRecommendationRequest,
    db: Session = Depends(get_db)
):
    return chatbot_service.recommend_size(
        db=db,
        product_id=data.product_id,
        height=data.height,
        weight=data.weight,
        body_shape=data.body_shape,
        preferred_fit=data.preferred_fit
    )
