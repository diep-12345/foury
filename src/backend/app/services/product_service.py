
from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.product import Product
from app.models.product_variant import ProductVariant
from app.models.product_image import ProductImage

from app.repositories.product_repository import (
    get_all_products,
    get_product_by_id,
    create_product,
    update_product,
    hide_product,
    get_variant_by_sku
)


# =========================
# GET PRODUCT LIST
# =========================

def get_products(
    db: Session,
    keyword=None,
    category_id=None,
    min_price=None,
    max_price=None,
    page=1,
    limit=12
):
    return get_all_products(
        db=db,
        keyword=keyword,
        category_id=category_id,
        min_price=min_price,
        max_price=max_price,
        status="active",
        page=page,
        limit=limit
    )


# =========================
# GET PRODUCT DETAIL
# =========================

def get_product_detail(db: Session, product_id: int):
    product = get_product_by_id(db, product_id)

    if product is None or product.status != "active":
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy sản phẩm"
        )

    return product


# =========================
# CREATE PRODUCT
# =========================

def create_new_product(db: Session, data):
    category = db.get(Category, data.category_id)

    if category is None:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy danh mục"
        )

    if not category.is_active:
        raise HTTPException(
            status_code=400,
            detail="Danh mục hiện không hoạt động"
        )

    # Kiểm tra SKU trùng lặp
    skus = [variant.sku for variant in data.variants]

    if len(skus) != len(set(skus)):
        raise HTTPException(
            status_code=409,
            detail="Các biến thể có SKU bị trùng lặp"
        )

    for sku in skus:
        if get_variant_by_sku(db, sku):
            raise HTTPException(
                status_code=409,
                detail=f"SKU {sku} đã tồn tại"
            )

    product = Product(
        name=data.name,
        description=data.description,
        category_id=data.category_id,
        base_price=data.base_price,
        sale_price=data.sale_price,
        status="active"
    )

    product.variants = [
        ProductVariant(**variant.model_dump())
        for variant in data.variants
    ]

    product.images = [
        ProductImage(**image.model_dump())
        for image in data.images
    ]

    try:
        create_product(db, product)
        db.commit()
        db.refresh(product)
        return product

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Dữ liệu sản phẩm bị trùng hoặc không hợp lệ"
        )


# =========================
# UPDATE PRODUCT
# =========================

def update_existing_product(
    db: Session,
    product_id: int,
    data
):
    product = get_product_by_id(db, product_id)

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy sản phẩm"
        )

    update_data = data.model_dump(exclude_unset=True)

    # Kiểm tra danh mục mới
    new_category_id = update_data.get("category_id")

    if new_category_id is not None:
        category = db.get(Category, new_category_id)

        if category is None or not category.is_active:
            raise HTTPException(
                status_code=404,
                detail="Danh mục không tồn tại hoặc không hoạt động"
            )

    # Kiểm tra giá sau cập nhật
    new_base_price = update_data.get(
        "base_price", product.base_price
    )
    new_sale_price = update_data.get(
        "sale_price", product.sale_price
    )

    if (
        new_sale_price is not None
        and new_sale_price > new_base_price
    ):
        raise HTTPException(
            status_code=422,
            detail="Giá khuyến mãi không được lớn hơn giá gốc"
        )

    try:
        update_product(db, product, update_data)
        db.commit()
        db.refresh(product)
        return product

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Không thể cập nhật sản phẩm"
        )


# =========================
# HIDE PRODUCT
# =========================

def hide_existing_product(db: Session, product_id: int):
    product = get_product_by_id(db, product_id)

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy sản phẩm"
        )

    hide_product(db, product)
    db.commit()

    return {
        "message": "Đã ẩn sản phẩm thành công"
    }