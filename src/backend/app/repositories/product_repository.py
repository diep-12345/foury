
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.product import Product
from app.models.product_variant import ProductVariant
from app.models.product_image import ProductImage
from app.utils.search import (
    normalize_search_text,
    normalized_text_column,
)


def get_all_products(
    db: Session,
    keyword: str | None = None,
    category_id: int | None = None,
    min_price: Decimal | None = None,
    max_price: Decimal | None = None,
    size: str | None = None,
    color: str | None = None,
    sort: str = "newest",
    exclude_ids: list[int] | None = None,
    status: str = "active",
    page: int = 1,
    limit: int = 12
):
    query = db.query(Product)

    if status is not None:
        query = query.filter(Product.status == status)

    if exclude_ids:
        query = query.filter(
            Product.product_id.not_in(exclude_ids)
        )

    if keyword:
        normalized_keyword = normalize_search_text(keyword)
        if normalized_keyword:
            query = query.filter(
                normalized_text_column(Product.name).ilike(
                    f"%{normalized_keyword}%"
                )
            )

    if category_id is not None:
        query = query.filter(Product.category_id == category_id)

    actual_price = func.coalesce(
        Product.sale_price,
        Product.base_price
    )

    if min_price is not None:
        query = query.filter(actual_price >= min_price)

    if max_price is not None:
        query = query.filter(actual_price <= max_price)

    # Chỉ JOIN bảng biến thể khi có lọc size hoặc màu
    if size is not None or color is not None:
        query = query.join(ProductVariant)

        if size is not None:
            query = query.filter(ProductVariant.size == size)

        if color is not None:
            normalized_color = normalize_search_text(color)
            query = query.filter(
                normalized_text_column(ProductVariant.color).ilike(
                    normalized_color
                )
            )

    # Đếm số sản phẩm duy nhất, tránh đếm trùng do JOIN
    total = query.with_entities(
        Product.product_id
    ).distinct().count()

    # Sắp xếp sản phẩm
    if sort == "price_asc":
        query = query.order_by(
            actual_price.asc(),
            Product.product_id.asc()
        )
    elif sort == "price_desc":
        query = query.order_by(
            actual_price.desc(),
            Product.product_id.asc()
        )
    else:
        query = query.order_by(
            Product.created_at.desc(),
            Product.product_id.desc()
        )

    products = (
        query.distinct()
        .options(
            selectinload(Product.variants),
            selectinload(Product.images)
        )
        .offset((page - 1) * limit)
        .limit(limit)
        .all()
    )

    return products, total


def get_product_by_id(db: Session, product_id: int):
    return (
        db.query(Product)
        .options(
            selectinload(Product.variants),
            selectinload(Product.images)
        )
        .filter(Product.product_id == product_id)
        .first()
    )


def get_product_favorite_ids(db: Session, product_ids: list[int], user_id: int):
    if not product_ids:
        return set()

    from app.models.product_favorite import ProductFavorite

    return set(
        db.scalars(
            select(ProductFavorite.product_id).where(
                ProductFavorite.user_id == user_id,
                ProductFavorite.product_id.in_(product_ids),
            )
        ).all()
    )


def create_product(db: Session, product: Product):
    db.add(product)
    db.flush()
    return product


def update_product(db: Session, product: Product, data: dict):
    for key, value in data.items():
        setattr(product, key, value)

    db.flush()
    return product


def hide_product(db: Session, product: Product):
    product.status = "hidden"
    db.flush()
    return product


def get_variant_by_sku(db: Session, sku: str):
    return (
        db.query(ProductVariant)
        .filter(ProductVariant.sku == sku)
        .first()
    )


def get_variant_by_product_size_color(
    db: Session,
    product_id: int,
    size: str,
    color: str
):
    return (
        db.query(ProductVariant)
        .filter(
            ProductVariant.product_id == product_id,
            ProductVariant.size == size,
            ProductVariant.color == color
        )
        .first()
    )


def create_variant(db: Session, variant: ProductVariant):
    db.add(variant)
    db.flush()
    return variant


def create_image(db: Session, image: ProductImage):
    db.add(image)
    db.flush()
    return image
