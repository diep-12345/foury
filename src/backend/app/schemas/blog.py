
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

class BlogCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    content: str = Field(min_length=1)
    thumbnail_url: str | None = None


class BlogUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=255)
    content: str | None = None
    thumbnail_url: str | None = None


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
    is_liked: bool = False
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
    status: str
    created_at: datetime
    author: BlogAuthorResponse


class BlogStatusUpdate(BaseModel):
    status: Literal["published", "hidden"]


class BlogCommentStatusUpdate(BaseModel):
    status: Literal["visible", "hidden"]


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
    is_liked: bool = False