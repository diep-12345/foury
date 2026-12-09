from decimal import Decimal

from sqlalchemy import (
    BigInteger,
    Integer,
    Numeric,
    ForeignKey,
    CheckConstraint,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

class ReturnItem(Base):
    __tablename__ = "return_items"

    return_item_id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True
    )

    return_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("return_requests.return_id", ondelete="CASCADE"),
        nullable=False
    )

    order_item_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("order_items.order_item_id", ondelete="RESTRICT"),
        nullable=False
    )

    quantity: Mapped[int] = mapped_column(
        Integer,
        nullable=False
    )

    unit_price: Mapped[Decimal] = mapped_column(
        Numeric(14, 0),
        nullable=False
    )

    __table_args__ = (
        CheckConstraint(
            "quantity > 0",
            name="ck_return_items_quantity"
        ),
        CheckConstraint(
            "unit_price >= 0",
            name="ck_return_items_unit_price"
        ),
        UniqueConstraint(
            "return_id",
            "order_item_id",
            name="uq_return_items_request_order_item"
        ),
    )

    return_request = relationship(
        "ReturnRequest",
        back_populates="items"
    )

    order_item = relationship("OrderItem")