from sqlalchemy import select, func
from sqlalchemy.orm import Session, selectinload

from app.models.product import Product
from app.models.product_favorite import ProductFavorite


def get_favorite(db: Session, user_id: int, product_id: int):
    return db.scalar(
        select(ProductFavorite).where(
            ProductFavorite.user_id == user_id,
            ProductFavorite.product_id == product_id,
        )
    )


def add_favorite(db: Session, user_id: int, product_id: int):
    favorite = ProductFavorite(user_id=user_id, product_id=product_id)
    db.add(favorite)
    db.flush()
    return favorite


def delete_favorite(db: Session, favorite: ProductFavorite):
    db.delete(favorite)
    db.flush()


def list_favorites(db: Session, user_id: int, page: int, limit: int):
    """Danh sách yêu thích, mới nhất trước. Chỉ lấy sản phẩm đang bán."""
    base = (
        select(ProductFavorite)
        .join(Product, Product.product_id == ProductFavorite.product_id)
        .where(
            ProductFavorite.user_id == user_id,
            Product.status == "active",
        )
    )

    total = db.scalar(
        select(func.count()).select_from(base.subquery())
    ) or 0

    items = db.scalars(
        base.options(
            selectinload(ProductFavorite.product).selectinload(
                Product.variants
            ),
            selectinload(ProductFavorite.product).selectinload(
                Product.images
            ),
        )
        .order_by(
            ProductFavorite.created_at.desc(),
            ProductFavorite.favorite_id.desc(),
        )
        .offset((page - 1) * limit)
        .limit(limit)
    ).all()

    return items, total


def count_favorites_by_product(db: Session) -> dict[int, int]:
    rows = db.execute(
        select(
            ProductFavorite.product_id,
            func.count(ProductFavorite.favorite_id),
        ).group_by(ProductFavorite.product_id)
    ).all()
    return {pid: cnt for pid, cnt in rows}


def get_favorite_product_ids(db: Session, user_id: int) -> set[int]:
    return set(
        db.scalars(
            select(ProductFavorite.product_id).where(
                ProductFavorite.user_id == user_id
            )
        ).all()
    )
