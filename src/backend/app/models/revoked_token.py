
from datetime import datetime

from sqlalchemy import Integer, Text, DateTime, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class RevokedToken(Base):
    __tablename__ = "revoked_tokens"

    # Khóa chính
    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    # JWT bị thu hồi
    token: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        unique=True
    )

    # Thời gian hết hạn của token
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False
    )

    # Thời gian thu hồi
    created_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
        server_default=func.now()
    )

    # Khóa ngoại liên kết với users
    user_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("users.user_id"),
        nullable=True
    )

    # Quan hệ với User
    user: Mapped["User | None"] = relationship(
        "User",
        back_populates="revoked_tokens"
    )
