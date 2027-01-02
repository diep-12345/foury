from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload, selectinload

from app.models.product import Product
from app.models.order import Order
from app.models.order_item import OrderItem
from app.models.product_variant import ProductVariant
from app.models.review import Review
from app.models.review_image import ReviewImage


def get_product_by_id(db: Session, product_id: int):
    return db.query(Product).filter(
        Product.product_id == product_id
    ).first()


def get_order_item(db: Session, order_item_id: int):
    return db.query(OrderItem).options(
        joinedload(OrderItem.order),
        joinedload(OrderItem.variant)
    ).filter(
        OrderItem.order_item_id == order_item_id
    ).first()


def get_review_by_order_item(db: Session, order_item_id: int):
    return db.query(Review).filter(
        Review.order_item_id == order_item_id
    ).first()


def get_pending_review_items(db: Session, user_id: int):
    return db.query(OrderItem).join(
        Order,
        Order.order_id == OrderItem.order_id
    ).join(
        ProductVariant,
        ProductVariant.variant_id == OrderItem.variant_id
    ).join(
        Product,
        Product.product_id == ProductVariant.product_id
    ).outerjoin(
        Review,
        Review.order_item_id == OrderItem.order_item_id
    ).filter(
        Order.user_id == user_id,
        Order.status == "delivered",
        OrderItem.variant_id.is_not(None),
        Review.review_id.is_(None)
    ).options(
        joinedload(OrderItem.order),
        joinedload(OrderItem.variant).joinedload(
            ProductVariant.product
        )
    ).order_by(
        Order.updated_at.desc(),
        OrderItem.order_item_id.asc()
    ).all()


def create_review(
    db: Session,
    user_id: int,
    product_id: int,
    order_item_id: int,
    rating: int,
    content: str | None,
    image_urls: list[str]
):
    review = Review(
        user_id=user_id,
        product_id=product_id,
        order_item_id=order_item_id,
        rating=rating,
        comment=content,
        status="visible"
    )

    db.add(review)
    db.flush()

    for image_url in image_urls:
        db.add(
            ReviewImage(
                review_id=review.review_id,
                image_url=image_url
            )
        )

    db.commit()

    return get_review_by_id(db, review.review_id)


def get_review_by_id(db: Session, review_id: int):
    return db.query(Review).options(
        joinedload(Review.user),
        selectinload(Review.images)
    ).filter(
        Review.review_id == review_id
    ).first()


def get_reviews(
    db: Session,
    product_id: int,
    rating: int | None,
    has_images: bool | None,
    sort: str,
    page: int,
    limit: int
):
    query = db.query(Review).options(
        joinedload(Review.user),
        selectinload(Review.images)
    ).filter(
        Review.product_id == product_id,
        Review.status == "visible"
    )

    if rating is not None:
        query = query.filter(Review.rating == rating)

    if has_images is True:
        query = query.filter(Review.images.any())

    elif has_images is False:
        query = query.filter(~Review.images.any())

    if sort == "oldest":
        query = query.order_by(Review.created_at.asc())
    elif sort == "highest":
        query = query.order_by(Review.rating.desc(), Review.created_at.desc())
    elif sort == "lowest":
        query = query.order_by(Review.rating.asc(), Review.created_at.desc())
    else:
        query = query.order_by(Review.created_at.desc())

    total = query.count()

    items = query.offset(
        (page - 1) * limit
    ).limit(limit).all()

    average_rating = db.query(
        func.avg(Review.rating)
    ).filter(
        Review.product_id == product_id,
        Review.status == "visible"
    ).scalar()

    return items, total, float(average_rating or 0)


def update_review(
    db: Session,
    review: Review,
    rating: int | None,
    content: str | None,
    update_rating: bool,
    update_content: bool
):
    if update_rating:
        review.rating = rating

    if update_content:
        review.comment = content

    db.commit()

    return get_review_by_id(db, review.review_id)


def add_review_images(
    db: Session,
    review_id: int,
    image_urls: list[str]
):
    for image_url in image_urls:
        db.add(
            ReviewImage(
                review_id=review_id,
                image_url=image_url
            )
        )

    db.commit()

    return get_review_by_id(db, review_id)


def hide_review(db: Session, review: Review):
    review.status = "hidden"

    db.commit()

def get_my_reviews(db: Session, user_id: int):
    return db.query(Review).options(
        joinedload(Review.user),
        joinedload(Review.order_item)
    ).filter(
        Review.user_id == user_id
    ).order_by(Review.created_at.desc()).all()
