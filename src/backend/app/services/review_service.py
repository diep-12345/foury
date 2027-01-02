from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.review import Review
from app.repositories import review_repository
from app.schemas.review import (
    ReviewResponse,
    ReviewImageResponse,
    ReviewListResponse,
    PendingReviewListResponse,
    PendingReviewItemResponse,
    MyReviewItemResponse,
    MyReviewListResponse,
)


MAX_IMAGES = 5
MAX_FILE_SIZE = 5 * 1024 * 1024

def _build_review_response(review: Review):
    return ReviewResponse(
        review_id=review.review_id,
        user_id=review.user_id,
        user_name=review.user.full_name,
        product_id=review.product_id,
        order_item_id=review.order_item_id,
        rating=review.rating,
        content=review.comment,
        status=review.status,
        images=[
            ReviewImageResponse(
                image_id=image.image_id,
                image_url=image.image_url
            )
            for image in review.images
        ]
    )


def get_product_reviews(
    db: Session,
    product_id: int,
    rating: int | None,
    has_images: bool | None,
    page: int,
    limit: int,
    sort: str
):
    product = review_repository.get_product_by_id(
        db, product_id
    )

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Sản phẩm không tồn tại"
        )

    items, total, average_rating = review_repository.get_reviews(
        db=db,
        product_id=product_id,
        rating=rating,
        has_images=has_images,
        sort=sort,
        page=page,
        limit=limit
    )

    return ReviewListResponse(
        items=[
            _build_review_response(item)
            for item in items
        ],
        total=total,
        average_rating=round(average_rating, 2)
    )


def get_pending_reviews(
    db: Session,
    user_id: int
):
    items = review_repository.get_pending_review_items(
        db=db,
        user_id=user_id
    )

    return PendingReviewListResponse(
        items=[
            PendingReviewItemResponse(
                order_item_id=item.order_item_id,
                order_id=item.order_id,
                product_id=item.variant.product_id,
                product_name=item.product_name,
                variant_info=item.variant_info,
                image_url=item.image_url,
                quantity=item.quantity
            )
            for item in items
        ],
        total=len(items)
    )


def create_product_review(
    db: Session,
    user_id: int,
    product_id: int,
    order_item_id: int,
    rating: int,
    content: str | None,
    image_urls: list[str]
):
    product = review_repository.get_product_by_id(
        db, product_id
    )

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Sản phẩm không tồn tại"
        )

    if len(image_urls) > MAX_IMAGES:
        raise HTTPException(
            status_code=422,
            detail=f"Chỉ được gửi tối đa {MAX_IMAGES} ảnh"
        )

    order_item = review_repository.get_order_item(
        db, order_item_id
    )

    # Kiểm tra đơn hàng và người mua.
    if (
        not order_item
        or order_item.order.user_id != user_id
        or order_item.order.status != "delivered"
        or not order_item.variant
        or order_item.variant.product_id != product_id
    ):
        raise HTTPException(
            status_code=403,
            detail="Bạn chưa đủ điều kiện đánh giá sản phẩm này"
        )

    existing_review = review_repository.get_review_by_order_item(
        db, order_item_id
    )

    if existing_review:
        raise HTTPException(
            status_code=409,
            detail="Đơn hàng này đã được dùng để đánh giá"
        )

    try:
        review = review_repository.create_review(
            db=db,
            user_id=user_id,
            product_id=product_id,
            order_item_id=order_item_id,
            rating=rating,
            content=content,
            image_urls=image_urls
        )
    except IntegrityError as exc:
        db.rollback()

        constraint_name = getattr(
            getattr(exc.orig, "diag", None),
            "constraint_name",
            None
        )

        if constraint_name != "uq_reviews_order_item":
            raise

        raise HTTPException(
            status_code=409,
            detail="Đơn hàng này đã được dùng để đánh giá"
        )

    return _build_review_response(review)


def update_my_review(
    db: Session,
    review_id: int,
    current_user,
    data
):
    review = review_repository.get_review_by_id(
        db, review_id
    )

    if not review:
        raise HTTPException(
            status_code=404,
            detail="Đánh giá không tồn tại"
        )

    if review.user_id != current_user.user_id and current_user.role != "admin":
        raise HTTPException(
            status_code=403,
            detail="Bạn không có quyền sửa đánh giá này"
        )

    update_data = data.model_dump(exclude_unset=True)

    if not update_data:
        raise HTTPException(
            status_code=422,
            detail="Vui lòng cung cấp thông tin cần cập nhật"
        )

    review = review_repository.update_review(
        db=db,
        review=review,
        rating=data.rating,
        content=data.content,
        update_rating="rating" in update_data,
        update_content="content" in update_data
    )

    return _build_review_response(review)


def upload_review_images(
    db: Session,
    review_id: int,
    current_user,
    image_urls: list[str]
):
    review = review_repository.get_review_by_id(
        db, review_id
    )

    if not review:
        raise HTTPException(
            status_code=404,
            detail="Đánh giá không tồn tại"
        )

    if (
        review.user_id != current_user.user_id
        and current_user.role != "admin"
    ):
        raise HTTPException(
            status_code=403,
            detail="Bạn không có quyền thêm ảnh cho đánh giá này"
        )

    if not image_urls:
        raise HTTPException(
            status_code=422,
            detail="Vui lòng cung cấp ít nhất một ảnh"
        )

    if len(review.images) + len(image_urls) > MAX_IMAGES:
        raise HTTPException(
            status_code=413,
            detail=f"Mỗi đánh giá chỉ được có tối đa {MAX_IMAGES} ảnh"
        )

    if any(
        not url.startswith("/uploads/reviews/")
        for url in image_urls
    ):
        raise HTTPException(
            status_code=422,
            detail="URL ảnh không hợp lệ"
        )

    review = review_repository.add_review_images(
        db=db,
        review_id=review_id,
        image_urls=image_urls
    )

    return _build_review_response(review)

def delete_my_review(
    db: Session,
    review_id: int,
    current_user
):
    review = review_repository.get_review_by_id(
        db, review_id
    )

    if not review:
        raise HTTPException(
            status_code=404,
            detail="Đánh giá không tồn tại"
        )

    if review.user_id != current_user.user_id and current_user.role != "admin":
        raise HTTPException(
            status_code=403,
            detail="Bạn không có quyền xóa đánh giá này"
        )

    review_repository.hide_review(db, review)

def get_my_reviews(db: Session, user_id: int):
    reviews = review_repository.get_my_reviews(db=db, user_id=user_id)
    return MyReviewListResponse(
        items=[
            MyReviewItemResponse(
                review_id=review.review_id,
                product_id=review.product_id,
                order_item_id=review.order_item_id,
                product_name=review.order_item.product_name,
                variant_info=review.order_item.variant_info,
                image_url=review.order_item.image_url,
                quantity=review.order_item.quantity,
                rating=review.rating,
                content=review.comment,
                status=review.status,
                images=[
                    ReviewImageResponse(image_id=image.image_id, image_url=image.image_url)
                    for image in review.images
                ]
            )
            for review in reviews
        ],
        total=len(reviews)
    )
