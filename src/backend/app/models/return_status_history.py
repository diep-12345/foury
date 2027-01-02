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

class ReturnStatusHistory(Base):
    __tablename__ = "return_status_history"

    history_id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True
    )

    return_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("return_requests.return_id", ondelete="CASCADE"),
        nullable=False
    )

    status_type: Mapped[str] = mapped_column(
        String(20),
        nullable=False
    )

    old_status: Mapped[str | None] = mapped_column(
        String(30)
    )

    new_status: Mapped[str] = mapped_column(
        String(30),
        nullable=False
    )

    changed_by: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("users.user_id", ondelete="SET NULL")
    )

    note: Mapped[str | None] = mapped_column(Text)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now()
    )

    __table_args__ = (
        CheckConstraint(
            "status_type IN ('decision', 'processing')",
            name="ck_return_history_status_type"
        ),
    )

    return_request = relationship(
        "ReturnRequest",
        back_populates="status_history"
    )

    admin = relationship(
        "User",
        foreign_keys=[changed_by]
    )