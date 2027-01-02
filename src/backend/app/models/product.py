
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    Integer,
    String,
    Text,
    Numeric,
    DateTime,
    ForeignKey,
    text,
    func
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Product(Base):
    __tablename__ = "products"

    product_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    category_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("categories.category_id"),
        nullable=False
    )

    name: Mapped[str] = mapped_column(
        String(255),
        nullable=False
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    base_price: Mapped[Decimal] = mapped_column(
        Numeric(14, 0),
        nullable=False
    )

    sale_price: Mapped[Decimal | None] = mapped_column(
        Numeric(14, 0),
        nullable=True
    )

    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        server_default=text("'active'")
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

    # Quan hệ với danh mục
    category: Mapped["Category"] = relationship(
        "Category",
        back_populates="products"
    )

    # Quan hệ với biến thể sản phẩm
    variants: Mapped[list["ProductVariant"]] = relationship(
        "ProductVariant",
        back_populates="product"
    )

    # Quan hệ với hình ảnh sản phẩm
    images: Mapped[list["ProductImage"]] = relationship(
        "ProductImage",
        back_populates="product"
    )
