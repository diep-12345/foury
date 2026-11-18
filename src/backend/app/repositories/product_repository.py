
from decimal import Decimal

from sqlalchemy import func
from sqlalchemy.orm import Session, selectinload

from app.models.product import Product
from app.models.product_variant import ProductVariant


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

    # Lọc theo trạng thái
    if status is not None:
        query = query.filter(Product.status == status)

    # Tìm kiếm theo tên sản phẩm
    if keyword:
        query = query.filter(Product.name.ilike(f"%{keyword}%"))

    # Lọc theo danh mục
    if category_id is not None:
        query = query.filter(Product.category_id == category_id)

    # Lấy giá bán thực tế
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
