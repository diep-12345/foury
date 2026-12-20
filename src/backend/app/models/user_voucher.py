from sqlalchemy import BigInteger
from datetime import datetime

from sqlalchemy import (
    Integer,
    String,
    DateTime,
    ForeignKey,
    UniqueConstraint,
    CheckConstraint,
    text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class UserVoucher(Base):
    __tablename__ = "user_vouchers"

    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "voucher_id",
            name="uq_user_vouchers_user_voucher"
        ),
        CheckConstraint(
            "status IN ('available', 'used', 'expired')",
            name="ck_user_vouchers_status"
        ),

        CheckConstraint(
            "(status = 'used' AND used_at IS NOT NULL) "
            "OR (status IN ('available', 'expired') AND used_at IS NULL)",
            name="ck_user_vouchers_used_at"
        ),

    )

    # Khóa chính
    user_voucher_id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True
    )

    # Người sở hữu voucher
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False
    )

    # Voucher được cấp
    voucher_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("vouchers.voucher_id", ondelete="CASCADE"),
        nullable=False
    )

    # Trạng thái
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        server_default=text("'available'")
    )

    # Thời gian cấp và sử dụng
    assigned_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now()
    )

    used_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True
    )

    order_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("orders.order_id", ondelete="SET NULL"),
        nullable=True
    )

    # Quan hệ
    user: Mapped["User"] = relationship(
        "User",
        back_populates="user_vouchers"
    )

    voucher: Mapped["Voucher"] = relationship(
        "Voucher",
        back_populates="user_vouchers"
    )
