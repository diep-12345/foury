
import { get, post, patch, remove, put } from './apiClient.js'

// Lấy danh sách bài viết
export function getBlogs(params = {}) {
  return get('/blogs', {
    keyword: params.keyword,
    author_id: params.author_id,
    page: params.page || 1,
    limit: params.limit || 10,
  })
}

// Lấy chi tiết bài viết
export function getBlogDetail(blogId) {
  return get(`/blogs/${blogId}`)
}

// Đăng bài viết mới
export function createBlog(data) {
  return post('/blogs', {
    title: data.title,
    content: data.content,
    cover_image_url: data.cover_image_url || null,
  })
}

// Sửa bài viết
export function updateBlog(blogId, data) {
  const body = {}
  if (data.title !== undefined) body.title = data.title
  if (data.content !== undefined) body.content = data.content
  if (data.cover_image_url !== undefined) body.cover_image_url = data.cover_image_url || null
  return patch(`/blogs/${blogId}`, body)
}

// Xóa bài viết
export function deleteBlog(blogId) {
  return remove(`/blogs/${blogId}`)
}

// Thích bài viết
export function likeBlog(blogId) {
  return put(`/blogs/${blogId}/like`)
}

// Bỏ thích bài viết
export function unlikeBlog(blogId) {
  return remove(`/blogs/${blogId}/like`)
}

// Lấy danh sách bình luận
export function getBlogComments(blogId, params = {}) {
  return get(`/blogs/${blogId}/comments`, {
    page: params.page || 1,
    limit: params.limit || 10,
  })
}

// Thêm bình luận hoặc trả lời bình luận
export function createBlogComment(blogId, data) {
  return post(`/blogs/${blogId}/comments`, {
    content: data.content,
    ...(data.parent_id != null ? { parent_id: data.parent_id } : {}),
  })
}

// Sửa bình luận
export function updateBlogComment(commentId, data) {
  return patch(`/blogs/comments/${commentId}`, {
    content: data.content,
  })
}

// Xóa bình luận
export function deleteBlogComment(commentId) {
  return remove(`/blogs/comments/${commentId}`)
}
