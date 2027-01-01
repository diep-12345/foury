from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Integer,
    String,
    DateTime,
    ForeignKey,
    CheckConstraint,
    Index,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


INTERACTION_TYPES = (
    "view",
    "favorite",
    "unfavorite",
    "add_to_cart",
    "remove_from_cart",
    "purchase",
    "purchase_intent",
    "search",
    "category",
)


class UserProductInteraction(Base):
    """Nhật ký mọi hành vi của người dùng với sản phẩm (chỉ ghi thêm)."""

    __tablename__ = "user_product_interactions"

    interaction_id: Mapped[int] = mapped_column(
        BigInteger, primary_key=True, autoincrement=True
    )

    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
    )

    product_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("products.product_id", ondelete="CASCADE"),
        nullable=False,
    )

    interaction_type: Mapped[str] = mapped_column(String(30), nullable=False)

    # Chỉ có giá trị với interaction_type = 'purchase'
    order_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("orders.order_id", ondelete="SET NULL"),
        nullable=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    __table_args__ = (
        CheckConstraint(
            "interaction_type IN ('view','favorite','unfavorite',"
            "'add_to_cart','remove_from_cart','purchase','purchase_intent',"
            "'search','category')",
            name="ck_interactions_type",
        ),
        CheckConstraint(
            "interaction_type IN ('purchase','purchase_intent') "
            "OR order_id IS NULL",
            name="ck_interactions_order_id",
        ),
        Index(
            "ix_interactions_user_created", "user_id", "created_at"
        ),
        Index(
            "ix_interactions_product_type", "product_id", "interaction_type"
        ),
        Index(
            "ix_interactions_user_product_type_created",
            "user_id", "product_id", "interaction_type", "created_at",
        ),
    )