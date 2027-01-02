
from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Integer,
    String,
    Text,
    DateTime,
    ForeignKey,
    CheckConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class OrderStatusHistory(Base):
    __tablename__ = "order_status_history"

    history_id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True
    )

    order_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("orders.order_id", ondelete="CASCADE"),
        nullable=False
    )

    old_status: Mapped[str | None] = mapped_column(
        String(20),
        nullable=True
    )

    new_status: Mapped[str] = mapped_column(
        String(20),
        nullable=False
    )

    changed_by: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("users.user_id", ondelete="SET NULL"),
        nullable=True
    )

    note: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now()
    )

    __table_args__ = (
        CheckConstraint(
            "old_status IS NULL OR old_status IN "
            "('pending','confirmed','shipping','delivered','cancelled','returned')",
            name="ck_order_history_old_status"
        ),
        CheckConstraint(
            "new_status IN "
            "('pending','confirmed','shipping','delivered','cancelled','returned')",
            name="ck_order_history_new_status"
        ),
    )

    order = relationship(
        "Order",
        back_populates="status_history"
    )

    admin = relationship("User")
