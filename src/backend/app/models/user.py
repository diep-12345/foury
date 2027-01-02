from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    String,
    Integer,
    Text,
    DateTime,
    Boolean,
    Numeric,
    ForeignKey,
    CheckConstraint,
    text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class User(Base):
    __tablename__ = "users"

    __table_args__ = (
        CheckConstraint(
            "total_spent >= 0",
            name="ck_users_total_spent"
        ),
        CheckConstraint(
            "completed_orders_count >= 0",
            name="ck_users_completed_orders_count"
        ),
    )

    # Khóa chính
    user_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    # Thông tin tài khoản
    email: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
        unique=True
    )

    phone: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        unique=True
    )

    password_hash: Mapped[str] = mapped_column(
        String(255),
        nullable=False
    )

    full_name: Mapped[str] = mapped_column(
        String(100),
        nullable=False
    )

    avatar_url: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    # Phân quyền
    role: Mapped[str] = mapped_column(
        String(10),
        nullable=False,
        server_default=text("'user'")
    )

    # Thời gian tạo và cập nhật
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

    # Phiên bản token
    token_version: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        server_default=text("0")
    )

    # Trạng thái tài khoản
    is_email_verified: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        server_default=text("true")
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        server_default=text("true")
    )

    failed_login_attempts: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        server_default=text("0")
    )

    login_locked_until: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True
    )

    # Hạng thành viên
    tier_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey(
            "membership_tiers.tier_id",
            ondelete="SET NULL"
        ),
        nullable=True
    )

    total_spent: Mapped[Decimal] = mapped_column(
        Numeric(14, 0),
        nullable=False,
        server_default=text("0")
    )

    completed_orders_count: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        server_default=text("0")
    )

    tier_updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now()
    )

    last_tier_reviewed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True
    )

    last_delivered_order_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True
    )

    # Quan hệ với bảng revoked_tokens
    revoked_tokens: Mapped[list["RevokedToken"]] = relationship(
        "RevokedToken",
        back_populates="user"
    )

    # Quan hệ với bảng membership_tiers
    membership_tier: Mapped["MembershipTier | None"] = relationship(
        "MembershipTier",
        back_populates="users"
    )

    # Quan hệ với bảng user_vouchers
    user_vouchers: Mapped[list["UserVoucher"]] = relationship(
        "UserVoucher",
        back_populates="user"
    )