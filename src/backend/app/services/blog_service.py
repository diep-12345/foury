
from datetime import date

from fastapi import HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.repositories import blog_repository
from app.schemas.blog import (
    BlogResponse,
    BlogAuthorResponse,
    BlogListResponse,
    BlogCommentResponse,
    BlogCommentListResponse,
    BlogLikeResponse,
    BlogStatsResponse,
)

from app.utils.image_upload import save_image, delete_image


# =========================
# HELPER
# =========================

def _is_admin(user):
    return getattr(user, "role", None) == "admin"


def _check_owner_or_admin(user, owner_id: int):
    if user.user_id != owner_id and not _is_admin(user):
        raise HTTPException(
            status_code=403,
            detail="Bạn không có quyền thực hiện thao tác này"
        )


def _build_blog_response(blog):
    return BlogResponse(
        blog_id=blog.blog_id,
        user_id=blog.user_id,
        title=blog.title,
        content=blog.content,
        thumbnail_url=blog.thumbnail_url,
        status=blog.status,
        created_at=blog.created_at,
        author=BlogAuthorResponse(
            user_id=blog.user.user_id,
            full_name=blog.user.full_name,
            avatar_url=blog.user.avatar_url
        )
    )


def _build_comment_response(comment):
    return BlogCommentResponse(
        comment_id=comment.comment_id,
        blog_id=comment.blog_id,
        user_id=comment.user_id,
        parent_id=comment.parent_id,
        content=comment.content,
        created_at=comment.created_at,
        author=BlogAuthorResponse(
            user_id=comment.user.user_id,
            full_name=comment.user.full_name,
            avatar_url=comment.user.avatar_url
        )
    )


def _get_blog_or_404(db: Session, blog_id: int):
    blog = blog_repository.get_blog_by_id(db, blog_id)

    if blog is None or blog.status != "published":
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy bài viết"
        )

    return blog


def _get_comment_or_404(db: Session, comment_id: int):
    comment = blog_repository.get_comment_by_id(db, comment_id)

    if comment is None:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy bình luận"
        )

    return comment


# =========================
# BLOG
# =========================

def get_blogs(
    db: Session,
    keyword: str | None = None,
    author_id: int | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    page: int = 1,
    limit: int = 10
):
    keyword = keyword.strip() if keyword else None

    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=422,
            detail="Ngày bắt đầu không được lớn hơn ngày kết thúc"
        )

    items, total = blog_repository.get_blogs(
        db=db,
        keyword=keyword or None,
        author_id=author_id,
        start_date=start_date,
        end_date=end_date,
        page=page,
        limit=limit
    )

    return BlogListResponse(
        items=[_build_blog_response(blog) for blog in items],
        total=total
    )


def get_blog_detail(db: Session, blog_id: int):
    blog = _get_blog_or_404(db, blog_id)
    return _build_blog_response(blog)


def create_blog(
    db: Session,
    user,
    title: str,
    content: str,
    cover_image: UploadFile | None
):
    title = title.strip()
    content = content.strip()

    if not title:
        raise HTTPException(
            status_code=422,
            detail="Tiêu đề không được để trống"
        )

    if not content:
        raise HTTPException(
            status_code=422,
            detail="Nội dung bài viết không được để trống"
        )

    image_url = (
        save_image(cover_image, "blogs")
        if cover_image is not None
        else None
    )

    try:
        blog = blog_repository.create_blog(
            db=db,
            user_id=user.user_id,
            title=title,
            content=content,
            thumbnail_url=image_url
        )

        return _build_blog_response(blog)

    except Exception:
        delete_image(image_url)
        raise


def update_blog(
    db: Session,
    blog_id: int,
    user,
    title: str | None,
    content: str | None,
    cover_image: UploadFile | None,
    remove_cover_image: bool
):
    blog = _get_blog_or_404(db, blog_id)

    _check_owner_or_admin(user, blog.user_id)

    if cover_image is not None and remove_cover_image:
        raise HTTPException(
            status_code=422,
            detail="Không thể vừa thay ảnh vừa yêu cầu xóa ảnh"
        )

    update_data = {}

    if title is not None:
        title = title.strip()

        if not title:
            raise HTTPException(
                status_code=422,
                detail="Tiêu đề không được để trống"
            )

        update_data["title"] = title

    if content is not None:
        content = content.strip()

        if not content:
            raise HTTPException(
                status_code=422,
                detail="Nội dung bài viết không được để trống"
            )

        update_data["content"] = content

    old_image_url = blog.thumbnail_url
    new_image_url = None

    if cover_image is not None:
        new_image_url = save_image(cover_image, "blogs")
        update_data["thumbnail_url"] = new_image_url

    elif remove_cover_image:
        update_data["thumbnail_url"] = None

    if not update_data:
        raise HTTPException(
            status_code=422,
            detail="Bạn chưa cung cấp thông tin cần cập nhật"
        )

    try:
        updated_blog = blog_repository.update_blog(
            db=db,
            blog=blog,
            data=update_data
        )

    except Exception:
        delete_image(new_image_url)
        raise

    # Chỉ xóa ảnh cũ sau khi database cập nhật thành công
    if old_image_url and (
        cover_image is not None or remove_cover_image
    ):
        delete_image(old_image_url)

    return _build_blog_response(updated_blog)


def delete_blog(db: Session, blog_id: int, user):
    blog = _get_blog_or_404(db, blog_id)

    _check_owner_or_admin(user, blog.user_id)

    blog_repository.hide_blog(db, blog)


# =========================
# BLOG LIKES
# =========================

def like_blog(db: Session, blog_id: int, user):
    _get_blog_or_404(db, blog_id)

    blog_repository.add_blog_like(
        db=db,
        blog_id=blog_id,
        user_id=user.user_id
    )

    return BlogLikeResponse(
        liked=True,
        like_count=blog_repository.count_blog_likes(db, blog_id)
    )


def unlike_blog(db: Session, blog_id: int, user):
    _get_blog_or_404(db, blog_id)

    blog_repository.remove_blog_like(
        db=db,
        blog_id=blog_id,
        user_id=user.user_id
    )

    return BlogLikeResponse(
        liked=False,
        like_count=blog_repository.count_blog_likes(db, blog_id)
    )


# =========================
# BLOG COMMENTS
# =========================

def get_blog_comments(
    db: Session,
    blog_id: int,
    page: int = 1,
    limit: int = 10
):
    _get_blog_or_404(db, blog_id)

    items, total = blog_repository.get_blog_comments(
        db=db,
        blog_id=blog_id,
        page=page,
        limit=limit
    )

    return BlogCommentListResponse(
        items=[_build_comment_response(comment) for comment in items],
        total=total
    )


def create_blog_comment(db: Session, blog_id: int, user, data):
    _get_blog_or_404(db, blog_id)

    content = data.content.strip()

    if not content:
        raise HTTPException(
            status_code=422,
            detail="Nội dung bình luận không được để trống"
        )

    if data.parent_id is not None:
        parent = blog_repository.get_comment_by_id(
            db,
            data.parent_id
        )

        if parent is None or parent.blog_id != blog_id:
            raise HTTPException(
                status_code=404,
                detail="Không tìm thấy bình luận cha trong bài viết này"
            )

    comment = blog_repository.create_blog_comment(
        db=db,
        blog_id=blog_id,
        user_id=user.user_id,
        content=content,
        parent_id=data.parent_id
    )

    return _build_comment_response(comment)


def update_blog_comment(db: Session, comment_id: int, user, data):
    comment = _get_comment_or_404(db, comment_id)

    _get_blog_or_404(db, comment.blog_id)
    _check_owner_or_admin(user, comment.user_id)

    content = data.content.strip()

    if not content:
        raise HTTPException(
            status_code=422,
            detail="Nội dung bình luận không được để trống"
        )

    comment = blog_repository.update_blog_comment(
        db=db,
        comment=comment,
        content=content
    )

    return _build_comment_response(comment)


def delete_blog_comment(db: Session, comment_id: int, user):
    comment = _get_comment_or_404(db, comment_id)

    _get_blog_or_404(db, comment.blog_id)
    _check_owner_or_admin(user, comment.user_id)

    blog_repository.delete_blog_comment(db, comment)


# =========================
# BLOG STATS
# =========================

def get_blog_stats(db: Session, blog_id: int):
    _get_blog_or_404(db, blog_id)

    return BlogStatsResponse(
        blog_id=blog_id,
        like_count=blog_repository.count_blog_likes(db, blog_id),
        comment_count=blog_repository.count_blog_comments(db, blog_id)
    )