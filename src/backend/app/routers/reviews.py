
from typing import Literal

from fastapi import (
    APIRouter,
    Depends,
    Query,
    Response,
    status
)
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.security import get_current_user
from app.schemas.review import (
    ReviewCreate,
    ReviewUpdate,
    ReviewResponse,
    ReviewListResponse,
    ReviewImageUpload,
    PendingReviewListResponse,
    MyReviewListResponse
)
from app.services import review_service


router = APIRouter(tags=["Reviews"])


@router.get(
    "/reviews/pending",
    response_model=PendingReviewListResponse,
    summary="Danh sách sản phẩm chờ đánh giá"
)
def get_pending_reviews(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return review_service.get_pending_reviews(
        db=db,
        user_id=current_user.user_id
    )




@router.get(
    "/reviews/my",
    response_model=MyReviewListResponse,
    summary="Danh sách đánh giá của tôi"
)
def get_my_reviews(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return review_service.get_my_reviews(
        db=db,
        user_id=current_user.user_id
    )


@router.get(
    "/products/{product_id}/reviews",
    response_model=ReviewListResponse,
    summary="Xem đánh giá công khai của sản phẩm"
)
def get_product_reviews(
    product_id: int,
    rating: int | None = Query(default=None, ge=1, le=5),
    has_images: bool | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=1, le=100),
    sort: Literal["newest", "oldest", "highest", "lowest"] = "newest",
    db: Session = Depends(get_db)
):
    return review_service.get_product_reviews(
        db=db,
        product_id=product_id,
        rating=rating,
        has_images=has_images,
        page=page,
        limit=limit,
        sort=sort
    )


@router.post(
    "/products/{product_id}/reviews",
    response_model=ReviewResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Tạo đánh giá sản phẩm"
)
def create_review(
    product_id: int,
    data: ReviewCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return review_service.create_product_review(
        db=db,
        user_id=current_user.user_id,
        product_id=product_id,
        order_item_id=data.order_item_id,
        rating=data.rating,
        content=data.content,
        image_urls=data.image_urls
    )


@router.patch(
    "/reviews/{review_id}",
    response_model=ReviewResponse,
    summary="Sửa đánh giá"
)
def update_review(
    review_id: int,
    data: ReviewUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return review_service.update_my_review(
        db,
        review_id,
        current_user,
        data
    )


@router.post(
    "/reviews/{review_id}/images",
    response_model=ReviewResponse,
    summary="Thêm ảnh vào đánh giá"
)
def upload_review_images(
    review_id: int,
    data: ReviewImageUpload,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return review_service.upload_review_images(
        db=db,
        review_id=review_id,
        current_user=current_user,
        image_urls=data.image_urls
    )


@router.delete(
    "/reviews/{review_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Ẩn đánh giá"
)
def delete_review(
    review_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    review_service.delete_my_review(
        db,
        review_id,
        current_user
    )

    return Response(status_code=status.HTTP_204_NO_CONTENT)