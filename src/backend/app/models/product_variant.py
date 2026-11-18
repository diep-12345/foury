
from sqlalchemy import Integer, String, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class ProductVariant(Base):
    __tablename__ = "product_variants"

    variant_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    product_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("products.product_id", ondelete="CASCADE"),
        nullable=False
    )

    size: Mapped[str] = mapped_column(
        String(10),
        nullable=False
    )

    color: Mapped[str] = mapped_column(
        String(50),
        nullable=False
    )

    sku: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        unique=True
    )

    stock_quantity: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        server_default="0"
    )

    product = relationship(
        "Product",
        back_populates="variants"
    )
