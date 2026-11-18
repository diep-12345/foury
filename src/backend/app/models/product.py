
from datetime import datetime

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

    # Khóa chính
    product_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    # Khóa ngoại liên kết danh mục
    category_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("categories.category_id"),
        nullable=False
    )

    # Thông tin sản phẩm
    name: Mapped[str] = mapped_column(
        String(255),
        nullable=False
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    # Giá gốc
    base_price: Mapped[float] = mapped_column(
        Numeric(14, 0),
        nullable=False
    )

    # Giá khuyến mãi
    sale_price: Mapped[float | None] = mapped_column(
        Numeric(14, 0),
        nullable=True
    )

    # Trạng thái sản phẩm
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        server_default=text("'active'")
    )

    # Thời gian tạo
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now()
    )

    # Quan hệ với Category
    category = relationship(
        "Category",
        back_populates="products"
    )
