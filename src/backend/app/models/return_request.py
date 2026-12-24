from datetime import datetime

from sqlalchemy import (
    Integer,
    String,
    Text,
    DateTime,
    ForeignKey,
    func,
    CheckConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class ReturnRequest(Base):
    __tablename__ = "return_requests"

    return_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    order_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("orders.order_id"),
        nullable=False
    )

    reason: Mapped[str] = mapped_column(
        Text,
        nullable=False
    )

    description: Mapped[str | None] = mapped_column(Text)
    evidence_image_url: Mapped[str | None] = mapped_column(Text)

    return_method: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="pickup"
    )

    status: Mapped[str | None] = mapped_column(
        String(20),
        default="pending"
    )

    processing_status: Mapped[str] = mapped_column(
        String(30),
        nullable=False,
        default="not_started"
    )

    decision_reason: Mapped[str | None] = mapped_column(Text)

    decided_by: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("users.user_id", ondelete="SET NULL")
    )

    decided_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True)
    )

    bank_name: Mapped[str | None] = mapped_column(
        String(100)
    )

    bank_account_number: Mapped[str | None] = mapped_column(
        String(50)
    )

    bank_account_name: Mapped[str | None] = mapped_column(
        String(100)
    )

    refund_status: Mapped[str | None] = mapped_column(
        String(20),
        default="not_refunded"
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now()
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now()
    )

    __table_args__ = (
        CheckConstraint(
            "status IN ('pending', 'approved', 'rejected')",
            name="ck_return_requests_status"
        ),
        CheckConstraint(
            "refund_status IN ('not_refunded', 'refunded')",
            name="ck_return_requests_refund_status"
        ),
        CheckConstraint(
            "return_method = 'pickup'",
            name="ck_return_requests_method"
        ),
        CheckConstraint(
            """
            processing_status IN (
                'not_started',
                'awaiting_pickup',
                'picked_up',
                'received',
                'inspecting',
                'completed'
            )
            """,
            name="ck_return_requests_processing_status"
        ),
    )

    order = relationship("Order")

    admin = relationship(
        "User",
        foreign_keys=[decided_by]
    )

    items = relationship(
        "ReturnItem",
        back_populates="return_request",
        cascade="all, delete-orphan"
    )

    images = relationship(
        "ReturnImage",
        back_populates="return_request",
        cascade="all, delete-orphan"
    )

    status_history = relationship(
        "ReturnStatusHistory",
        back_populates="return_request",
        cascade="all, delete-orphan",
        order_by="ReturnStatusHistory.created_at"
    )

    refund = relationship(
        "Refund",
        back_populates="return_request",
        uselist=False
    )