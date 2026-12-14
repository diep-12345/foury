from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Integer,
    Text,
    DateTime,
    ForeignKey,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

class ReturnImage(Base):
    __tablename__ = "return_images"

    image_id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True
    )

    return_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("return_requests.return_id", ondelete="CASCADE"),
        nullable=False
    )

    image_url: Mapped[str] = mapped_column(
        Text,
        nullable=False
    )

    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now()
    )

    return_request = relationship(
        "ReturnRequest",
        back_populates="images"
    )