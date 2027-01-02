from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database import get_db
from app.schemas.recommendation import RecommendationListResponse
from app.services import recommendation_service


router = APIRouter(
    prefix="/api/recommendations",
    tags=["Recommendations"]
)


@router.get(
    "/personal",
    response_model=RecommendationListResponse,
    summary="Sản phẩm đề xuất cho tôi (Hybrid)"
)
def get_personal_recommendations(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=12, ge=1, le=50),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    # user_id lấy từ token, không nhận từ frontend
    return recommendation_service.get_personal_recommendations(
        db, current_user.user_id, page, limit
    )
