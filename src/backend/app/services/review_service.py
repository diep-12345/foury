from io import BytesIO
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, UploadFile
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy.orm import Session

from app.models.review import Review
from app.repositories import review_repository
from app.schemas.review import (
    ReviewResponse,
    ReviewImageResponse,
    ReviewListResponse
)


MAX_IMAGES = 5
MAX_FILE_SIZE = 5 * 1024 * 1024

UPLOAD_DIR = Path(__file__).resolve().parents[2] / "uploads" / "reviews"

ALLOWED_FORMATS = {
    "JPEG": ".jpg",
    "PNG": ".png",
    "WEBP": ".webp"
}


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

    review = review_repository.create_review(
        db=db,
        user_id=user_id,
        product_id=product_id,
        order_item_id=order_item_id,
        rating=rating,
        content=content,
        image_urls=image_urls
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
    files: list[UploadFile]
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
            detail="Bạn không có quyền tải ảnh cho đánh giá này"
        )

    if not files:
        raise HTTPException(
            status_code=422,
            detail="Vui lòng chọn ít nhất một ảnh"
        )

    if len(review.images) + len(files) > MAX_IMAGES:
        raise HTTPException(
            status_code=413,
            detail=f"Mỗi đánh giá chỉ được có tối đa {MAX_IMAGES} ảnh"
        )

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    saved_paths = []
    image_urls = []

    try:
        for file in files:
            content = file.file.read(MAX_FILE_SIZE + 1)

            if not content:
                raise HTTPException(
                    status_code=422,
                    detail="File ảnh không được để trống"
                )

            if len(content) > MAX_FILE_SIZE:
                raise HTTPException(
                    status_code=413,
                    detail="Mỗi ảnh không được vượt quá 5MB"
                )

            try:
                image = Image.open(BytesIO(content))
                image.verify()

                image = Image.open(BytesIO(content))
                image_format = image.format
                image = ImageOps.exif_transpose(image)

            except (UnidentifiedImageError, OSError):
                raise HTTPException(
                    status_code=422,
                    detail="File tải lên không phải ảnh hợp lệ"
                )

            if image_format not in ALLOWED_FORMATS:
                raise HTTPException(
                    status_code=422,
                    detail="Chỉ chấp nhận ảnh JPEG, PNG hoặc WEBP"
                )

            extension = ALLOWED_FORMATS[image_format]
            filename = f"{uuid4().hex}{extension}"
            file_path = UPLOAD_DIR / filename

            if image_format == "JPEG":
                image = image.convert("RGB")

            image.save(file_path, format=image_format)

            saved_paths.append(file_path)
            image_urls.append(f"/uploads/reviews/{filename}")

    except Exception:
        for path in saved_paths:
            path.unlink(missing_ok=True)
        raise

    review = review_repository.add_review_images(
        db,
        review_id,
        image_urls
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