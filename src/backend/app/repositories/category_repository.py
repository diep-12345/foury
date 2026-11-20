
from sqlalchemy.orm import Session

from app.models.category import Category


def get_all_categories(db: Session, active: bool | None = True):
    query = db.query(Category)

    if active is not None:
        query = query.filter(Category.is_active == active)

    return query.order_by(Category.category_id.asc()).all()


def get_category_by_id(db: Session, category_id: int):
    return (
        db.query(Category)
        .filter(Category.category_id == category_id)
        .first()
    )


def get_category_by_slug(db: Session, slug: str):
    return (
        db.query(Category)
        .filter(Category.slug == slug)
        .first()
    )