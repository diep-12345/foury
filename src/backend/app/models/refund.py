from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    BigInteger,
    Integer,
    String,
    Text,
    Numeric,
    DateTime,
    ForeignKey,
    CheckConstraint,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

class Refund(Base):
    __tablename__ = "refunds"

    refund_id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True
    )

    return_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("return_requests.return_id", ondelete="RESTRICT"),
        nullable=False
    )

    amount: Mapped[Decimal] = mapped_column(
        Numeric(14, 0),
        nullable=False
    )

    method: Mapped[str] = mapped_column(
        String(30),
        nullable=False
    )

    reference: Mapped[str | None] = mapped_column(
        String(100)
    )

    note: Mapped[str | None] = mapped_column(Text)

    refund_status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="refunded"
    )

    processed_by: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("users.user_id", ondelete="SET NULL")
    )

    refunded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now()
    )

    __table_args__ = (
        CheckConstraint(
            "amount >= 0",
            name="ck_refunds_amount"
        ),
        CheckConstraint(
            "refund_status = 'refunded'",
            name="ck_refunds_status"
        ),
        UniqueConstraint(
            "return_id",
            name="uq_refunds_return_id"
        ),
    )

    return_request = relationship(
        "ReturnRequest",
        back_populates="refund"
    )

    admin = relationship(
        "User",
        foreign_keys=[processed_by]
    )