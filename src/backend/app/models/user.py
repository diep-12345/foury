
from datetime import datetime

from sqlalchemy import String, Integer, Text, DateTime, Boolean, text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class User(Base):
    __tablename__ = "users"

    # Khóa chính
    user_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    # Thông tin tài khoản
    email: Mapped[str] = mapped_column(
        String,
        nullable=False,
        unique=True
    )

    phone: Mapped[str] = mapped_column(
        String,
        nullable=False,
        unique=True
    )

    password_hash: Mapped[str] = mapped_column(
        String,
        nullable=False
    )

    full_name: Mapped[str] = mapped_column(
        String,
        nullable=False
    )

    avatar_url: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    # Phân quyền
    role: Mapped[str] = mapped_column(
        String,
        nullable=False,
        server_default=text("'user'")
    )

    # Thời gian tạo tài khoản
    created_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
        server_default=func.now()
    )

    # Phiên bản token
    token_version: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        server_default=text("0")
    )

    # Trạng thái xác thực email
    is_email_verified: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        server_default=text("false")
    )

    # Quan hệ với bảng revoked_tokens
    revoked_tokens: Mapped[list["RevokedToken"]] = relationship(
        "RevokedToken",
        back_populates="user"
    )
