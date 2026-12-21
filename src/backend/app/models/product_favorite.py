from datetime import datetime

from sqlalchemy import (
    Integer,
    DateTime,
    ForeignKey,
    UniqueConstraint,
    Index,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class ProductFavorite(Base):
    """Sản phẩm người dùng đang yêu thích.

    Bản ghi tồn tại = đang yêu thích. Bỏ yêu thích = xóa bản ghi
    (lịch sử vẫn được giữ trong user_product_interactions).
    """

    __tablename__ = "product_favorites"

    favorite_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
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

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    product = relationship("Product")

    __table_args__ = (
        UniqueConstraint(
            "user_id", "product_id", name="uq_product_favorites_user_product"
        ),
        Index("ix_product_favorites_user_created", "user_id", "created_at"),
        Index("ix_product_favorites_product", "product_id"),
    )