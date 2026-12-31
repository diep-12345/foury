
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload
from sqlalchemy.exc import IntegrityError
from datetime import date, datetime, time, timedelta
from app.models.blog import Blog
from app.models.blog_comment import BlogComment
from app.models.blog_like import BlogLike
from app.models.user import User
from app.utils.search import (
    normalize_search_text,
    normalized_text_column,
)


# =========================
# BLOG
# =========================

def get_blog_by_id(db: Session, blog_id: int):
    return (
        db.query(Blog)
        .options(joinedload(Blog.user))
        .filter(Blog.blog_id == blog_id)
        .first()
    )


def get_blogs(
    db: Session,
    title: str | None = None,
    keyword: str | None = None,
    author_name: str | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    page: int = 1,
    limit: int = 10,
    include_hidden: bool = False,
):
    query = (
        db.query(Blog)
        .join(User, User.user_id == Blog.user_id)
        .options(joinedload(Blog.user))
    )

    if not include_hidden:
        query = query.filter(Blog.status == "published")

    if title:
        normalized_title = normalize_search_text(title)
        if normalized_title:
            query = query.filter(
                normalized_text_column(Blog.title).ilike(
                    f"%{normalized_title}%"
                )
            )

    if keyword:
        normalized_keyword = normalize_search_text(keyword)
        if normalized_keyword:
            search = f"%{normalized_keyword}%"
            query = query.filter(
                or_(
                    normalized_text_column(Blog.title).ilike(search),
                    normalized_text_column(Blog.content).ilike(search)
                )
            )

    if author_name:
        normalized_author_name = normalize_search_text(author_name)
        if normalized_author_name:
            query = query.filter(
                normalized_text_column(User.full_name).ilike(
                    f"%{normalized_author_name}%"
                )
            )

    if start_date is not None:
        start_datetime = datetime.combine(start_date, time.min)
        query = query.filter(Blog.created_at >= start_datetime)

    if end_date is not None:
        end_datetime = datetime.combine(
            end_date + timedelta(days=1),
            time.min
        )
        query = query.filter(Blog.created_at < end_datetime)

    total = query.count()

    items = (
        query
        .order_by(Blog.created_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
        .all()
    )

    return items, total
def create_blog(
    db: Session,
    user_id: int,
    title: str,
    content: str,
    thumbnail_url: str | None
):
    blog = Blog(
        user_id=user_id,
        title=title,
        content=content,
        thumbnail_url=thumbnail_url,
        status="published"
    )

    try:
        db.add(blog)
        db.commit()
        db.refresh(blog)
        return get_blog_by_id(db, blog.blog_id)

    except Exception:
        db.rollback()
        raise


def update_blog(db: Session, blog: Blog, data: dict):
    try:
        for key, value in data.items():
            setattr(blog, key, value)

        db.commit()
        db.refresh(blog)

        return get_blog_by_id(db, blog.blog_id)

    except Exception:
        db.rollback()
        raise


def hide_blog(db: Session, blog: Blog):
    try:
        blog.status = "hidden"
        db.commit()

    except Exception:
        db.rollback()
        raise


# =========================
# BLOG LIKES
# =========================

def get_blog_like(db: Session, blog_id: int, user_id: int):
    return (
        db.query(BlogLike)
        .filter(
            BlogLike.blog_id == blog_id,
            BlogLike.user_id == user_id
        )
        .first()
    )


def is_blog_liked(db: Session, blog_id: int, user_id: int | None):
    if user_id is None:
        return False

    return get_blog_like(db, blog_id, user_id) is not None


def add_blog_like(db: Session, blog_id: int, user_id: int):
    if get_blog_like(db, blog_id, user_id):
        return False

    like = BlogLike(
        blog_id=blog_id,
        user_id=user_id
    )

    try:
        db.add(like)
        db.commit()
        return True

    except IntegrityError:
        db.rollback()
        return False

    except Exception:
        db.rollback()
        raise


def remove_blog_like(db: Session, blog_id: int, user_id: int):
    like = get_blog_like(db, blog_id, user_id)

    if like is None:
        return False

    try:
        db.delete(like)
        db.commit()
        return True

    except Exception:
        db.rollback()
        raise


def count_blog_likes(db: Session, blog_id: int):
    return (
        db.query(func.count(BlogLike.like_id))
        .filter(BlogLike.blog_id == blog_id)
        .scalar()
    ) or 0

def count_blog_comments(db: Session, blog_id: int):
    return (
        db.query(func.count(BlogComment.comment_id))
        .filter(BlogComment.blog_id == blog_id)
        .scalar()
    ) or 0

# =========================
# BLOG COMMENTS
# =========================

def get_comment_by_id(db: Session, comment_id: int):
    return (
        db.query(BlogComment)
        .options(joinedload(BlogComment.user))
        .filter(BlogComment.comment_id == comment_id)
        .first()
    )


def get_blog_comments(
    db: Session,
    blog_id: int,
    page: int = 1,
    limit: int = 10,
    sort: str = "newest",
    include_hidden: bool = False,
):
    query = (
        db.query(BlogComment)
        .options(joinedload(BlogComment.user))
        .filter(BlogComment.blog_id == blog_id)
    )

    if not include_hidden:
        query = query.filter(BlogComment.status == "visible")

    total = query.count()

    order_clause = (
        BlogComment.created_at.desc()
        if sort == "newest"
        else BlogComment.created_at.asc()
    )

    items = (
        query
        .order_by(
            order_clause,
            BlogComment.comment_id.asc()
        )
        .offset((page - 1) * limit)
        .limit(limit)
        .all()
    )

    return items, total


def create_blog_comment(
    db: Session,
    blog_id: int,
    user_id: int,
    content: str,
    parent_id: int | None = None
):
    comment = BlogComment(
        blog_id=blog_id,
        user_id=user_id,
        content=content,
        parent_id=parent_id
    )

    try:
        db.add(comment)
        db.commit()
        db.refresh(comment)

        return get_comment_by_id(db, comment.comment_id)

    except Exception:
        db.rollback()
        raise


def update_blog_comment(
    db: Session,
    comment: BlogComment,
    content: str
):
    try:
        comment.content = content
        db.commit()
        db.refresh(comment)

        return get_comment_by_id(db, comment.comment_id)

    except Exception:
        db.rollback()
        raise


def update_blog_status(db: Session, blog: Blog, new_status: str):
    try:
        blog.status = new_status
        db.commit()
        db.refresh(blog)
        return get_blog_by_id(db, blog.blog_id)
    except Exception:
        db.rollback()
        raise


def update_comment_status(
    db: Session,
    comment: BlogComment,
    new_status: str,
):
    try:
        comment.status = new_status
        db.commit()
        db.refresh(comment)
        return get_comment_by_id(db, comment.comment_id)
    except Exception:
        db.rollback()
        raise


def delete_blog_comment(db: Session, comment: BlogComment):
    try:
        db.delete(comment)
        db.commit()

    except Exception:
        db.rollback()
        raise