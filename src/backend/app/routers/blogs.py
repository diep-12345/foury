
from fastapi import (
    APIRouter,
    Depends,
    Query,
    Form,
    File,
    UploadFile,
    Response,
    status
)
from sqlalchemy.orm import Session
from datetime import date
from app.database import get_db
from app.core.security import get_current_user
from app.schemas.blog import (
    BlogResponse,
    BlogListResponse,
    BlogCommentCreate,
    BlogCommentUpdate,
    BlogCommentResponse,
    BlogCommentListResponse,
    BlogLikeResponse,
    BlogStatsResponse
)

from app.services import blog_service


router = APIRouter(
    prefix="/blogs",
    tags=["Blogs"]
)


# =========================
# BLOG
# =========================

@router.get(
    "",
    response_model=BlogListResponse
)
def get_blogs(
    keyword: str | None = Query(default=None, max_length=255),
    author_id: int | None = Query(default=None, gt=0),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db)
):
    return blog_service.get_blogs(
        db=db,
        keyword=keyword,
        author_id=author_id,
        start_date=start_date,
        end_date=end_date,
        page=page,
        limit=limit
    )

@router.get(
    "/{blog_id}",
    response_model=BlogResponse
)
def get_blog_detail(
    blog_id: int,
    db: Session = Depends(get_db)
):
    return blog_service.get_blog_detail(
        db=db,
        blog_id=blog_id
    )


@router.post(
    "",
    response_model=BlogResponse,
    status_code=status.HTTP_201_CREATED
)
def create_blog(
    title: str = Form(...),
    content: str = Form(...),
    cover_image: UploadFile | None = File(default=None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return blog_service.create_blog(
        db=db,
        user=current_user,
        title=title,
        content=content,
        cover_image=cover_image
    )


@router.patch(
    "/{blog_id}",
    response_model=BlogResponse
)
def update_blog(
    blog_id: int,
    title: str | None = Form(default=None),
    content: str | None = Form(default=None),
    cover_image: UploadFile | None = File(default=None),
    remove_cover_image: bool = Form(default=False),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return blog_service.update_blog(
        db=db,
        blog_id=blog_id,
        user=current_user,
        title=title,
        content=content,
        cover_image=cover_image,
        remove_cover_image=remove_cover_image
    )


@router.delete(
    "/{blog_id}",
    status_code=status.HTTP_204_NO_CONTENT
)
def delete_blog(
    blog_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    blog_service.delete_blog(
        db=db,
        blog_id=blog_id,
        user=current_user
    )

    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.get(
    "/{blog_id}/stats",
    response_model=BlogStatsResponse
)
def get_blog_stats(
    blog_id: int,
    db: Session = Depends(get_db)
):
    return blog_service.get_blog_stats(
        db=db,
        blog_id=blog_id
    )

# =========================
# BLOG LIKES
# =========================

@router.put(
    "/{blog_id}/like",
    response_model=BlogLikeResponse
)
def like_blog(
    blog_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return blog_service.like_blog(
        db=db,
        blog_id=blog_id,
        user=current_user
    )


@router.delete(
    "/{blog_id}/like",
    response_model=BlogLikeResponse
)
def unlike_blog(
    blog_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return blog_service.unlike_blog(
        db=db,
        blog_id=blog_id,
        user=current_user
    )


# =========================
# BLOG COMMENTS
# =========================

@router.get(
    "/{blog_id}/comments",
    response_model=BlogCommentListResponse
)
def get_blog_comments(
    blog_id: int,
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db)
):
    return blog_service.get_blog_comments(
        db=db,
        blog_id=blog_id,
        page=page,
        limit=limit
    )


@router.post(
    "/{blog_id}/comments",
    response_model=BlogCommentResponse,
    status_code=status.HTTP_201_CREATED
)
def create_blog_comment(
    blog_id: int,
    data: BlogCommentCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return blog_service.create_blog_comment(
        db=db,
        blog_id=blog_id,
        user=current_user,
        data=data
    )


@router.patch(
    "/comments/{comment_id}",
    response_model=BlogCommentResponse
)
def update_blog_comment(
    comment_id: int,
    data: BlogCommentUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return blog_service.update_blog_comment(
        db=db,
        comment_id=comment_id,
        user=current_user,
        data=data
    )


@router.delete(
    "/comments/{comment_id}",
    status_code=status.HTTP_204_NO_CONTENT
)
def delete_blog_comment(
    comment_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    blog_service.delete_blog_comment(
        db=db,
        comment_id=comment_id,
        user=current_user
    )

    return Response(status_code=status.HTTP_204_NO_CONTENT)
