from datetime import datetime

from sqlalchemy import select, func, exists
from sqlalchemy.orm import Session

from app.models.user_product_interaction import UserProductInteraction as UPI


def add_interaction(
    db: Session,
    user_id: int,
    product_id: int,
    interaction_type: str,
    order_id: int | None = None,
):
    """Thêm một dòng nhật ký. Không commit, để service quyết định."""
    row = UPI(
        user_id=user_id,
        product_id=product_id,
        interaction_type=interaction_type,
        order_id=order_id,
    )
    db.add(row)
    return row


def add_interactions(
    db: Session,
    user_id: int,
    product_ids: list[int],
    interaction_type: str,
):
    rows = [
        UPI(
            user_id=user_id,
            product_id=product_id,
            interaction_type=interaction_type,
        )
        for product_id in set(product_ids)
    ]
    db.add_all(rows)
    return rows


def has_interaction_since(
    db: Session,
    user_id: int,
    product_id: int,
    interaction_type: str,
    since: datetime,
) -> bool:
    return bool(
        db.scalar(
            select(
                exists().where(
                    UPI.user_id == user_id,
                    UPI.product_id == product_id,
                    UPI.interaction_type == interaction_type,
                    UPI.created_at >= since,
                )
            )
        )
    )


def get_user_events(
    db: Session,
    user_id: int,
    since: datetime,
    max_rows: int = 3000,
):
    """Các tương tác gần nhất của một người dùng."""
    return db.execute(
        select(UPI.product_id, UPI.interaction_type, UPI.created_at)
        .where(UPI.user_id == user_id, UPI.created_at >= since)
        .order_by(UPI.created_at.desc())
        .limit(max_rows)
    ).all()


def get_recent_viewed_product_ids(
    db: Session,
    user_id: int,
    since: datetime,
) -> set[int]:
    rows = db.scalars(
        select(UPI.product_id)
        .where(
            UPI.user_id == user_id,
            UPI.interaction_type == "view",
            UPI.created_at >= since,
        )
        .distinct()
    ).all()
    return set(rows)


def get_purchased_product_ids(db: Session, user_id: int) -> set[int]:
    rows = db.scalars(
        select(UPI.product_id)
        .where(
            UPI.user_id == user_id,
            UPI.interaction_type == "purchase",
        )
        .distinct()
    ).all()
    return set(rows)


def count_distinct_users_by_product(
    db: Session, interaction_type: str, since: datetime
) -> dict[int, int]:
    rows = db.execute(
        select(UPI.product_id, func.count(func.distinct(UPI.user_id)))
        .where(
            UPI.interaction_type == interaction_type,
            UPI.created_at >= since,
        )
        .group_by(UPI.product_id)
    ).all()
    return {pid: cnt for pid, cnt in rows}


def count_distinct_orders_by_product(
    db: Session, since: datetime
) -> dict[int, int]:
    rows = db.execute(
        select(UPI.product_id, func.count(func.distinct(UPI.order_id)))
        .where(
            UPI.interaction_type == "purchase",
            UPI.order_id.is_not(None),
            UPI.created_at >= since,
        )
        .group_by(UPI.product_id)
    ).all()
    return {pid: cnt for pid, cnt in rows}
