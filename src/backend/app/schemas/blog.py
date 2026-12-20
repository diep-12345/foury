
from datetime import datetime

from pydantic import BaseModel


class BlogAuthorResponse(BaseModel):
    user_id: int
    full_name: str
    avatar_url: str | None


class BlogResponse(BaseModel):
    blog_id: int
    user_id: int
    title: str
    content: str
    thumbnail_url: str | None
    status: str | None
    created_at: datetime
    author: BlogAuthorResponse


class BlogListResponse(BaseModel):
    items: list[BlogResponse]
    total: int


class BlogCommentCreate(BaseModel):
    content: str
    parent_id: int | None = None


class BlogCommentUpdate(BaseModel):
    content: str


class BlogCommentResponse(BaseModel):
    comment_id: int
    blog_id: int
    user_id: int
    parent_id: int | None
    content: str
    created_at: datetime
    author: BlogAuthorResponse


class BlogCommentListResponse(BaseModel):
    items: list[BlogCommentResponse]
    total: int


class BlogLikeResponse(BaseModel):
    liked: bool
    like_count: int

class BlogStatsResponse(BaseModel):
    blog_id: int
    like_count: int
    comment_count: int
