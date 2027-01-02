from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.security import require_admin
from app.database import get_db
from app.repositories import report_repository as repo

router = APIRouter(
    prefix="/api/admin",
    tags=["Admin - Reports"],
    dependencies=[Depends(require_admin)],
)


@router.get("/reports/top-products")
def top_products(
    top: int = Query(3, ge=1, le=10),
    start_date: date | None = None,
    end_date: date | None = None,
    db: Session = Depends(get_db),
):
    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=422,
            detail="start_date không được lớn hơn end_date",
        )
    return repo.get_top_products_by_category(
        db,
        top=top,
        start_date=start_date,
        end_date=end_date,
    )


@router.get("/reports/revenue")
def revenue(
    start_date: date | None = None,
    end_date: date | None = None,
    db: Session = Depends(get_db),
):
    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=422,
            detail="start_date không được lớn hơn end_date",
        )
    return repo.get_daily_revenue(
        db,
        start_date=start_date,
        end_date=end_date,
    )
