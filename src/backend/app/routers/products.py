
from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, Depends, Path, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.security import require_admin, get_optional_user

from app.schemas.product import (
    ProductCreate,
    ProductUpdate,
    ProductResponse,
    ProductListResponse,
    ProductVariantCreate,
    ProductVariantResponse,
    ProductImageCreate,
    ProductImageResponse
)

from app.services.product_service import (
    get_products,
    get_product_detail,
    create_new_product,
    update_existing_product,
    hide_existing_product,
    add_product_variant,
    add_product_image
)


router = APIRouter(
    prefix="/api/products",
    tags=["Products"]
)


# GET PRODUCT LIST

@router.get("", response_model=ProductListResponse)
def get_product_list(
    keyword: str | None = None,
    category_id: int | None = Query(default=None, gt=0),
    min_price: Decimal | None = Query(default=None, ge=0),
    max_price: Decimal | None = Query(default=None, ge=0),
    size: str | None = None,
    color: str | None = None,
    sort: Literal["newest", "price_asc", "price_desc"] = "newest",
    exclude_ids: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=12, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user=Depends(get_optional_user),
):
    if (
        min_price is not None
        and max_price is not None
        and min_price > max_price
    ):
        from fastapi import HTTPException
        raise HTTPException(
            status_code=422,
            detail="Giá thấp nhất không được lớn hơn giá cao nhất"
        )

    products, total = get_products(
        db=db,
        keyword=keyword,
        category_id=category_id,
        min_price=min_price,
        max_price=max_price,
        size=size,
        color=color,
        sort=sort,
        exclude_ids=[
            int(product_id)
            for product_id in (exclude_ids or "").split(",")
            if product_id.strip().isdigit()
        ],
        page=page,
        limit=limit,
        user_id=current_user.user_id if current_user else None,
    )

    return {
        "items": products,
        "total": total,
        "page": page,
        "limit": limit
    }


# GET PRODUCT DETAIL

@router.get("/{product_id}", response_model=ProductResponse)
def get_product(
    product_id: int = Path(ge=1, le=2147483647),
    db: Session = Depends(get_db),
    current_user=Depends(get_optional_user),
):
    return get_product_detail(
        db,
        product_id,
        current_user.user_id if current_user else None,
    )


# CREATE PRODUCT (ADMIN)

@router.post(
    "",
    response_model=ProductResponse,
    status_code=201,
    dependencies=[Depends(require_admin)]
)
def create_product_api(
    data: ProductCreate,
    db: Session = Depends(get_db)
):
    return create_new_product(db, data)


# UPDATE PRODUCT (ADMIN)

@router.patch(
    "/{product_id}",
    response_model=ProductResponse,
    dependencies=[Depends(require_admin)]
)
def update_product_api(
    data: ProductUpdate,
    product_id: int = Path(ge=1, le=2147483647),
    db: Session = Depends(get_db)
):
    return update_existing_product(db, product_id, data)


# HIDE PRODUCT (ADMIN)

@router.delete(
    "/{product_id}",
    dependencies=[Depends(require_admin)]
)
def delete_product_api(
    db: Session = Depends(get_db),
    product_id: int = Path(ge=1, le=2147483647),
):
    return hide_existing_product(db, product_id)


# ADD PRODUCT VARIANT (ADMIN)

@router.post(
    "/{product_id}/variants",
    response_model=ProductVariantResponse,
    status_code=201,
    dependencies=[Depends(require_admin)]
)
def add_product_variant_api(
    data: ProductVariantCreate,
    product_id: int = Path(ge=1, le=2147483647),
    db: Session = Depends(get_db)
):
    return add_product_variant(db, product_id, data)


# ADD PRODUCT IMAGE (ADMIN)

@router.post(
    "/{product_id}/images",
    response_model=ProductImageResponse,
    status_code=201,
    dependencies=[Depends(require_admin)]
)
def add_product_image_api(
    data: ProductImageCreate,
    product_id: int = Path(ge=1, le=2147483647),
    db: Session = Depends(get_db)
):
    return add_product_image(db, product_id, data)
