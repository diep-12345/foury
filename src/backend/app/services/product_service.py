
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
    get_product_favorite_ids,
    create_product,
    update_product,
    hide_product,
    get_variant_by_sku,
    get_variant_by_product_size_color,
    create_variant,
    create_image
)



def get_products(
    db: Session,
    keyword=None,
    category_id=None,
    min_price=None,
    max_price=None,
    size=None,
    color=None,
    sort="newest",
    exclude_ids=None,
    page=1,
    limit=12,
    user_id: int | None = None,
):
    products, total = get_all_products(
        db=db,
        keyword=keyword,
        category_id=category_id,
        min_price=min_price,
        max_price=max_price,
        size=size,
        color=color,
        sort=sort,
        exclude_ids=exclude_ids,
        status="active",
        page=page,
        limit=limit
    )

    favorite_ids = (
        get_product_favorite_ids(
            db,
            [product.product_id for product in products],
            user_id,
        )
        if user_id else set()
    )

    for product in products:
        product.is_favorite = product.product_id in favorite_ids

    return products, total


def get_product_detail(
    db: Session,
    product_id: int,
    user_id: int | None = None,
):
    product = get_product_by_id(db, product_id)

    if product is None or product.status != "active":
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy sản phẩm"
        )

    favorite_ids = (
        get_product_favorite_ids(db, [product_id], user_id)
        if user_id else set()
    )
    product.is_favorite = product_id in favorite_ids

    return product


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


def update_existing_product(db: Session, product_id: int, data):
    product = get_product_by_id(db, product_id)

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy sản phẩm"
        )

    update_data = data.model_dump(exclude_unset=True)

    new_category_id = update_data.get("category_id")

    if new_category_id is not None:
        category = db.get(Category, new_category_id)

        if category is None or not category.is_active:
            raise HTTPException(
                status_code=404,
                detail="Danh mục không tồn tại hoặc không hoạt động"
            )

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


# =========================
# ADD PRODUCT VARIANT
# =========================

def add_product_variant(db: Session, product_id: int, data):
    product = get_product_by_id(db, product_id)

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy sản phẩm"
        )

    # Kiểm tra SKU đã tồn tại chưa
    if get_variant_by_sku(db, data.sku):
        raise HTTPException(
            status_code=409,
            detail="SKU này đã tồn tại"
        )

    # Kiểm tra sản phẩm đã có size và màu này chưa
    existing_variant = get_variant_by_product_size_color(
        db,
        product_id,
        data.size,
        data.color
    )

    if existing_variant:
        raise HTTPException(
            status_code=409,
            detail="Sản phẩm đã có biến thể với size và màu này"
        )

    variant = ProductVariant(
        product_id=product_id,
        **data.model_dump()
    )

    try:
        create_variant(db, variant)
        db.commit()
        db.refresh(variant)
        return variant

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Biến thể bị trùng SKU hoặc dữ liệu không hợp lệ"
        )


# =========================
# ADD PRODUCT IMAGE
# =========================

def add_product_image(db: Session, product_id: int, data):
    product = get_product_by_id(db, product_id)

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy sản phẩm"
        )

    image = ProductImage(
        product_id=product_id,
        **data.model_dump()
    )

    try:
        # Nếu ảnh mới là ảnh đại diện,
        # bỏ trạng thái đại diện của các ảnh cũ
        if data.is_primary:
            for old_image in product.images:
                old_image.is_primary = False

        create_image(db, image)
        db.commit()
        db.refresh(image)
        return image

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Không thể thêm hình ảnh sản phẩm"
        )
