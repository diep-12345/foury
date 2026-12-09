from sqlalchemy import Integer, ForeignKey, UniqueConstraint, CheckConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class CartItem(Base):
    __tablename__ = "cart_items"

    cart_item_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    cart_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("carts.cart_id", ondelete="CASCADE"),
        nullable=False
    )

    variant_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("product_variants.variant_id"),
        nullable=False
    )

    quantity: Mapped[int] = mapped_column(
        Integer,
        nullable=False
    )

    # Quan hệ với giỏ hàng
    cart = relationship(
        "Cart",
        back_populates="items"
    )

    # Quan hệ với biến thể sản phẩm
    variant = relationship(
        "ProductVariant"
    )

    __table_args__ = (
        UniqueConstraint(
            "cart_id",
            "variant_id",
            name="uq_cart_variant"
        ),
        CheckConstraint(
            "quantity > 0",
            name="ck_cart_item_quantity"
        )
    )