
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.repositories.category_repository import (
    get_all_categories,
    get_category_by_id,
    get_category_by_slug,
    create_category,
    update_category,
    delete_category,
)
from app.models.product import Product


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


def create_admin_category(db: Session, data):
    name = data.name.strip()
    slug = data.slug.strip()
    if get_category_by_slug(db, slug):
        raise HTTPException(status_code=409, detail="Slug danh mục đã tồn tại")
    if get_all_categories(db, active=None):
        if any(c.name.lower() == name.lower() for c in get_all_categories(db, active=None)):
            raise HTTPException(status_code=409, detail="Tên danh mục đã tồn tại")
    return create_category(db, name, slug)


def update_admin_category(db: Session, category_id: int, data):
    category = get_category_by_id(db, category_id)
    if category is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy danh mục")

    update_data = data.model_dump(exclude_unset=True)
    if "name" in update_data:
        update_data["name"] = update_data["name"].strip()
    if "slug" in update_data:
        update_data["slug"] = update_data["slug"].strip()
    if not update_data:
        raise HTTPException(status_code=422, detail="Bạn chưa cung cấp thông tin cần cập nhật")

    if "slug" in update_data:
        existing = get_category_by_slug(db, update_data["slug"])
        if existing and existing.category_id != category_id:
            raise HTTPException(status_code=409, detail="Slug danh mục đã tồn tại")
    if "name" in update_data:
        existing = next(
            (c for c in get_all_categories(db, active=None)
             if c.category_id != category_id
             and c.name.lower() == update_data["name"].lower()),
            None,
        )
        if existing:
            raise HTTPException(status_code=409, detail="Tên danh mục đã tồn tại")

    return update_category(db, category, update_data)


def delete_admin_category(db: Session, category_id: int):
    category = get_category_by_id(db, category_id)
    if category is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy danh mục")
    if db.query(Product).filter(Product.category_id == category_id).count():
        raise HTTPException(
            status_code=409,
            detail="Không thể xóa danh mục đang có sản phẩm",
        )
    delete_category(db, category)
