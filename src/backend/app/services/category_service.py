
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.repositories.category_repository import (
    get_all_categories,
    get_category_by_id,
    get_category_by_slug
)


def get_categories(db: Session, active: bool | None = True):
    return get_all_categories(db, active)


def get_category_detail(db: Session, category_id: int):
    category = get_category_by_id(db, category_id)

    if category is None:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy danh mục"
        )

    return category
