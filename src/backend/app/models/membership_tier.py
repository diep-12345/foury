from decimal import Decimal

from datetime import datetime

from sqlalchemy import (
    String,
    Integer,
    SmallInteger,
    Numeric,
    Text,
    DateTime,
    CheckConstraint,
    UniqueConstraint,
    text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class MembershipTier(Base):
    __tablename__ = "membership_tiers"

    __table_args__ = (
        CheckConstraint(
            "code IN ('bronze', 'silver', 'gold', 'diamond')",
            name="ck_membership_tiers_code"
        ),
        CheckConstraint(
            "tier_level BETWEEN 1 AND 4",
            name="ck_membership_tiers_level"
        ),
        CheckConstraint(
            "min_spent >= 0",
            name="ck_membership_tiers_min_spent"
        ),
        CheckConstraint(
            "min_orders >= 0",
            name="ck_membership_tiers_min_orders"
        ),
        UniqueConstraint("code", name="uq_membership_tiers_code"),
        UniqueConstraint("name", name="uq_membership_tiers_name"),
        UniqueConstraint("tier_level", name="uq_membership_tiers_level"),
    )

    # Khóa chính
    tier_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    # Thông tin hạng
    code: Mapped[str] = mapped_column(
        String(20),
        nullable=False
    )

    name: Mapped[str] = mapped_column(
        String(50),
        nullable=False
    )

    tier_level: Mapped[int] = mapped_column(
        SmallInteger,
        nullable=False
    )

    # Điều kiện đạt hạng
    min_spent: Mapped[Decimal] = mapped_column(
        Numeric(14, 0),
        nullable=False,
        server_default=text("0")
    )

    min_orders: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        server_default=text("0")
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    # Thời gian tạo
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now()
    )

    # Quan hệ với User
    users: Mapped[list["User"]] = relationship(
        "User",
        back_populates="membership_tier"
    )

    # Quan hệ với Voucher
    vouchers: Mapped[list["Voucher"]] = relationship(
        "Voucher",
        back_populates="membership_tier"
    )
