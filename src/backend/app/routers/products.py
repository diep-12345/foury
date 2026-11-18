
from decimal import Decimal

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.security import require_admin

from app.schemas.product import (
    ProductCreate,
    ProductUpdate,
    ProductResponse,
    ProductListResponse
)

from app.services.product_service import (
    get_products,
    get_product_detail,
    create_new_product,
    update_existing_product,
    hide_existing_product
)


router = APIRouter(
    prefix="/api/products",
    tags=["Products"]
)


# =========================
# GET PRODUCT LIST
# =========================

@router.get("", response_model=ProductListResponse)
def get_product_list(
    keyword: str | None = None,
    category_id: int | None = Query(default=None, gt=0),
    min_price: Decimal | None = Query(default=None, ge=0),
    max_price: Decimal | None = Query(default=None, ge=0),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=12, ge=1, le=100),
    db: Session = Depends(get_db)
):
    products, total = get_products(
        db=db,
        keyword=keyword,
        category_id=category_id,
        min_price=min_price,
        max_price=max_price,
        page=page,
        limit=limit
    )

    return {
        "items": products,
        "total": total,
        "page": page,
        "limit": limit
    }


# =========================
# GET PRODUCT DETAIL
# =========================

@router.get("/{product_id}", response_model=ProductResponse)
def get_product(
    product_id: int,
    db: Session = Depends(get_db)
):
    return get_product_detail(db, product_id)


# =========================
# CREATE PRODUCT (ADMIN)
# =========================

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


# =========================
# UPDATE PRODUCT (ADMIN)
# =========================

@router.patch(
    "/{product_id}",
    response_model=ProductResponse,
    dependencies=[Depends(require_admin)]
)
def update_product_api(
    product_id: int,
    data: ProductUpdate,
    db: Session = Depends(get_db)
):
    return update_existing_product(db, product_id, data)


# =========================
# HIDE PRODUCT (ADMIN)
# =========================

@router.delete(
    "/{product_id}",
    dependencies=[Depends(require_admin)]
)
def delete_product_api(
    product_id: int,
    db: Session = Depends(get_db)
):
    return hide_existing_product(db, product_id)