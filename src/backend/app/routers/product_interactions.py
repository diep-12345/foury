"""Yêu thích sản phẩm và ghi nhận lượt xem.

Router này PHẢI được include TRƯỚC router products trong main.py,
vì GET /api/products/favorites/me sẽ bị route GET /api/products/{product_id}
bắt mất nếu đứng sau.
"""

from fastapi import APIRouter, Depends, Path, Query, Response
from sqlalchemy.orm import Session

from app.core.security import get_current_user, get_optional_user
from app.database import get_db
from app.models.product import Product
from app.schemas.favorite import (
    FavoriteListResponse,
    FavoriteStatusResponse,
    ViewRecordedResponse,
    InteractionIntentRequest,
)
from app.services import favorite_service, interaction_service

from fastapi import HTTPException


router = APIRouter(
    prefix="/api/products",
    tags=["Product Favorites"]
)


@router.post(
    "/intents",
    summary="Ghi nhận ý định tìm kiếm hoặc xem theo danh mục"
)
def record_interaction_intent(
    data: InteractionIntentRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    existing_ids = {
        product.product_id
        for product in db.query(Product)
        .filter(
            Product.product_id.in_(data.product_ids),
            Product.status == "active",
        )
        .all()
    }

    if not existing_ids:
        return {"recorded": 0}

    valid_ids = [
        product_id
        for product_id in data.product_ids
        if product_id in existing_ids
    ]

    recorded = interaction_service.record_intents(
        db,
        current_user.user_id,
        valid_ids,
        data.interaction_type,
    )

    return {"recorded": recorded}


@router.get(
    "/favorites/me",
    response_model=FavoriteListResponse,
    summary="Danh sách sản phẩm yêu thích của tôi"
)
def get_my_favorites(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=12, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return favorite_service.get_my_favorites(
        db, current_user.user_id, page, limit
    )


@router.post(
    "/{product_id}/favorite",
    response_model=FavoriteStatusResponse,
    status_code=201,
    summary="Thêm sản phẩm vào yêu thích"
)
def add_favorite(
    response: Response,
    product_id: int = Path(ge=1, le=2147483647),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    favorite, created = favorite_service.add_favorite(
        db, current_user.user_id, product_id
    )

    # Đã yêu thích từ trước: trả 200, không tạo thêm bản ghi
    if not created:
        response.status_code = 200

    return {
        "product_id": product_id,
        "is_favorite": True,
        "favorited_at": favorite.created_at,
    }


@router.delete(
    "/{product_id}/favorite",
    response_model=FavoriteStatusResponse,
    summary="Bỏ yêu thích sản phẩm"
)
def remove_favorite(
    db: Session = Depends(get_db),
    product_id: int = Path(ge=1, le=2147483647),
    current_user=Depends(get_current_user)
):
    favorite_service.remove_favorite(
        db, current_user.user_id, product_id
    )

    return {
        "product_id": product_id,
        "is_favorite": False,
        "favorited_at": None,
    }


@router.get(
    "/{product_id}/favorite",
    response_model=FavoriteStatusResponse,
    summary="Kiểm tra trạng thái yêu thích"
)
def get_favorite_status(
    db: Session = Depends(get_db),
    product_id: int = Path(ge=1, le=2147483647),
    current_user=Depends(get_current_user)
):
    return favorite_service.get_favorite_status(
        db, current_user.user_id, product_id
    )


@router.post(
    "/{product_id}/view",
    response_model=ViewRecordedResponse,
    summary="Ghi nhận lượt xem sản phẩm"
)
def record_product_view(
    db: Session = Depends(get_db),
    product_id: int = Path(ge=1, le=2147483647),
    current_user=Depends(get_optional_user)
):
    if product_id < 1 or product_id > 2147483647:
        raise HTTPException(
            status_code=422,
            detail="ID sản phẩm không hợp lệ",
        )

    product = db.get(Product, product_id)

    if product is None or product.status != "active":
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy sản phẩm"
        )

    # Khách chưa đăng nhập: bỏ qua (bảng nhật ký gắn với user_id)
    if current_user is None:
        return {"recorded": False}

    recorded = interaction_service.record_view(
        db, current_user.user_id, product_id
    )

    return {"recorded": recorded}
