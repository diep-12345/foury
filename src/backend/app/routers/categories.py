
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.category import CategoryResponse
from app.services.category_service import get_categories

router = APIRouter(
    prefix="/api/categories",
    tags=["Categories"]
)


@router.get("", response_model=list[CategoryResponse])
def get_category_list(
    active: bool = Query(default=True),
    db: Session = Depends(get_db)
):
    return get_categories(db, active)
