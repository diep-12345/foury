
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    String,
    Integer,
    Numeric,
    DateTime,
    Boolean,
    Text,
    ForeignKey,
    CheckConstraint,
    UniqueConstraint,
    text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Voucher(Base):
    __tablename__ = "vouchers"

    __table_args__ = (
        CheckConstraint(
            "discount_type IN ('percent', 'fixed')",
            name="ck_vouchers_discount_type"
        ),
        CheckConstraint(
            "discount_value > 0",
            name="ck_vouchers_discount_value"
        ),
        CheckConstraint(
            "min_order_amount >= 0",
            name="ck_vouchers_min_order_amount"
        ),
        CheckConstraint(
            "used_count >= 0",
            name="ck_vouchers_used_count"
        ),

        CheckConstraint(
            "discount_type != 'percent' OR discount_value <= 100",
            name="ck_vouchers_percent_max"
        ),
        CheckConstraint(
            "end_at > start_at",
            name="ck_vouchers_date_range"
        ),
        CheckConstraint(
            "per_user_limit > 0",
            name="ck_vouchers_per_user_limit"
        ),

        UniqueConstraint("code", name="uq_vouchers_code"),
    )

    # Khóa chính
    voucher_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    # Thông tin voucher
    code: Mapped[str] = mapped_column(
        String(50),
        nullable=False
    )

    title: Mapped[str | None] = mapped_column(
        String(150),
        nullable=True
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    # Giá trị giảm
    discount_type: Mapped[str] = mapped_column(
        String(20),
        nullable=False
    )

    discount_value: Mapped[Decimal] = mapped_column(
        Numeric(14, 0),
        nullable=False
    )

    min_order_amount: Mapped[Decimal] = mapped_column(
        Numeric(14, 0),
        nullable=False,
        server_default=text("0")
    )

    max_discount_amount: Mapped[Decimal | None] = mapped_column(
        Numeric(14, 0),
        nullable=True
    )

    # Giới hạn sử dụng
    usage_limit: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True
    )

    used_count: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        server_default=text("0")
    )

    per_user_limit: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        server_default=text("1")
    )

    # Hạng thành viên tối thiểu được nhận
    min_tier_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey(
            "membership_tiers.tier_id",
            ondelete="SET NULL"
        ),
        nullable=True
    )

    # Thời gian và trạng thái
    start_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False
    )

    end_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        server_default=text("true")
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now()
    )

    # Quan hệ
    membership_tier: Mapped["MembershipTier | None"] = relationship(
        "MembershipTier",
        back_populates="vouchers"
    )

    user_vouchers: Mapped[list["UserVoucher"]] = relationship(
        "UserVoucher",
        back_populates="voucher"
    )