
from decimal import Decimal

from sqlalchemy import func
from sqlalchemy.orm import Session, selectinload

from app.models.product import Product
from app.models.product_variant import ProductVariant
from app.models.product_image import ProductImage


def get_all_products(
    db: Session,
    keyword: str | None = None,
    category_id: int | None = None,
    min_price: Decimal | None = None,
    max_price: Decimal | None = None,
    status: str = "active",
    page: int = 1,
    limit: int = 12
):
    query = db.query(Product)

    if status is not None:
        query = query.filter(Product.status == status)

    if keyword:
        query = query.filter(Product.name.ilike(f"%{keyword}%"))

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

    total = query.count()

    products = (
        query.options(
            selectinload(Product.variants),
            selectinload(Product.images)
        )
        .order_by(Product.created_at.desc())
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
