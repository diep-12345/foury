
from sqlalchemy import Integer, String, Boolean, text
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Category(Base):
    __tablename__ = "categories"

    # Khóa chính
    category_id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    # Tên danh mục
    name: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
        unique=True
    )

    # Đường dẫn thân thiện với URL
    slug: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
        unique=True
    )

    # Trạng thái hiển thị
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        server_default=text("true")
    )

    products = relationship(
    "Product",
    back_populates="category"
    )

