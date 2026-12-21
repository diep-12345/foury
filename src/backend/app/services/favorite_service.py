from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.product import Product
from app.repositories import favorite_repository as repo
from app.services import interaction_service


def _get_active_product(db: Session, product_id: int) -> Product:
    product = db.get(Product, product_id)

    if product is None or product.status != "active":
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy sản phẩm"
        )

    return product


def add_favorite(db: Session, user_id: int, product_id: int):
    """Thêm yêu thích. Trả về (favorite, created)."""
    _get_active_product(db, product_id)

    existing = repo.get_favorite(db, user_id, product_id)

    if existing:
        return existing, False

    try:
        favorite = repo.add_favorite(db, user_id, product_id)
        interaction_service.log_in_transaction(
            db, user_id, product_id, "favorite"
        )
        db.commit()
        db.refresh(favorite)
        return favorite, True

    except IntegrityError:
        # Hai request cùng lúc: bản ghi đã được request kia tạo
        db.rollback()
        existing = repo.get_favorite(db, user_id, product_id)

        if existing is None:
            raise HTTPException(
                status_code=409,
                detail="Không thể thêm sản phẩm yêu thích"
            )

        return existing, False


def remove_favorite(db: Session, user_id: int, product_id: int) -> bool:
    """Bỏ yêu thích. Trả về True nếu thật sự có xóa."""
    product = db.get(Product, product_id)

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy sản phẩm"
        )

    favorite = repo.get_favorite(db, user_id, product_id)

    if favorite is None:
        return False

    repo.delete_favorite(db, favorite)
    interaction_service.log_in_transaction(
        db, user_id, product_id, "unfavorite"
    )
    db.commit()
    return True


def get_favorite_status(db: Session, user_id: int, product_id: int):
    product = db.get(Product, product_id)

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy sản phẩm"
        )

    favorite = repo.get_favorite(db, user_id, product_id)

    return {
        "product_id": product_id,
        "is_favorite": favorite is not None,
        "favorited_at": favorite.created_at if favorite else None,
    }


def get_my_favorites(
    db: Session, user_id: int, page: int, limit: int
):
    items, total = repo.list_favorites(db, user_id, page, limit)

    return {
        "items": items,
        "total": total,
        "page": page,
        "limit": limit,
    }
