import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.repositories import interaction_repository as repo

logger = logging.getLogger(__name__)

# Một người xem lại cùng sản phẩm trong khoảng này chỉ tính 1 lượt xem
VIEW_THROTTLE_MINUTES = 30


def log_in_transaction(
    db: Session,
    user_id: int,
    product_id: int,
    interaction_type: str,
    order_id: int | None = None,
):
    """Ghi nhật ký cùng transaction với nghiệp vụ chính (caller tự commit)."""
    repo.add_interaction(
        db, user_id, product_id, interaction_type, order_id
    )


def log_safe(
    db: Session,
    user_id: int,
    product_id: int,
    interaction_type: str,
    order_id: int | None = None,
):
    """Ghi nhật ký riêng và commit ngay.

    Dùng cho các luồng đã commit xong (giỏ hàng). Lỗi ghi nhật ký
    không được làm hỏng thao tác chính của khách.
    """
    try:
        repo.add_interaction(
            db, user_id, product_id, interaction_type, order_id
        )
        db.commit()
    except Exception:
        db.rollback()
        logger.exception(
            "Không ghi được tương tác %s (user=%s, product=%s)",
            interaction_type, user_id, product_id,
        )


def record_view(db: Session, user_id: int, product_id: int) -> bool:
    """Ghi lượt xem. Trả về False nếu bị bỏ qua do xem lặp quá sát."""
    since = datetime.now(timezone.utc) - timedelta(
        minutes=VIEW_THROTTLE_MINUTES
    )

    if repo.has_interaction_since(
        db, user_id, product_id, "view", since
    ):
        return False

    repo.add_interaction(db, user_id, product_id, "view")
    db.commit()
    return True


def record_intents(
    db: Session,
    user_id: int,
    product_ids: list[int],
    interaction_type: str,
) -> int:
    if interaction_type not in {"search", "category"}:
        raise ValueError("Loại tương tác không hợp lệ")

    unique_ids = [
        product_id
        for product_id in dict.fromkeys(product_ids)
        if 1 <= product_id <= 2147483647
    ]

    if not unique_ids:
        return 0

    repo.add_interactions(
        db,
        user_id,
        unique_ids,
        interaction_type,
    )
    db.commit()
    return len(unique_ids)
