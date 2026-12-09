from sqlalchemy import Integer, ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class BlogLike(Base):
    __tablename__ = "blog_likes"

    like_id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    blog_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("blogs.blog_id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.user_id"), nullable=False)

    __table_args__ = (
        UniqueConstraint("blog_id", "user_id", name="uq_blog_likes_blog_user"),
    )

    blog = relationship("Blog", back_populates="likes")
    user = relationship("User")