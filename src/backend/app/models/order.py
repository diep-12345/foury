from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    Integer,
    String,
    Text,
    Numeric,
    DateTime,
    ForeignKey,
    CheckConstraint,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Order(Base):
    __tablename__ = "orders"

    order_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )

    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.user_id"), nullable=False
    )

    shipping_name: Mapped[str] = mapped_column(String(100), nullable=False)
    shipping_phone: Mapped[str] = mapped_column(String(20), nullable=False)
    shipping_address: Mapped[str] = mapped_column(Text, nullable=False)

    total_amount: Mapped[Decimal] = mapped_column(
        Numeric(14, 0), nullable=False
    )

    shipping_fee: Mapped[Decimal] = mapped_column(
        Numeric(14, 0),
        nullable=False,
        server_default=text("0")
    )

    payment_method: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default=text("'COD'")
    )

    payment_status: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default=text("'unpaid'")
    )

    status: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default=text("'pending'")
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now()
    )

    voucher_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("vouchers.voucher_id", ondelete="SET NULL"),
        nullable=True
    )

    discount_amount: Mapped[Decimal] = mapped_column(
        Numeric(14, 0),
        nullable=False,
        server_default=text("0")
    )

    note: Mapped[str | None] = mapped_column(Text, nullable=True)

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now()
    )

    __table_args__ = (
        CheckConstraint("total_amount >= 0", name="ck_orders_total_amount"),
        CheckConstraint("shipping_fee >= 0", name="ck_orders_shipping_fee"),
        CheckConstraint("discount_amount >= 0", name="ck_orders_discount_amount"),
        CheckConstraint(
            "payment_method IN ('COD','VNPAY','MOMO','BANK_TRANSFER','CREDIT_CARD')",
            name="ck_orders_payment_method"
        ),
        CheckConstraint(
            "payment_status IN ('unpaid','paid','refunded')",
            name="ck_orders_payment_status"
        ),
        CheckConstraint(
            "status IN ('pending','confirmed','shipping','delivered','cancelled','returned')",
            name="ck_orders_status"
        ),
    )

    user = relationship("User")
    voucher = relationship("Voucher")

    items = relationship(
        "OrderItem",
        back_populates="order",
        cascade="all, delete-orphan"
    )

    status_history = relationship(
        "OrderStatusHistory",
        back_populates="order",
        cascade="all, delete-orphan",
        order_by="OrderStatusHistory.created_at"
    )
