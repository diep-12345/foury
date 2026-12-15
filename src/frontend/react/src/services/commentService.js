// API bình luận bài viết
import { get, post, patch, remove } from './apiClient.js'

const getCommentUrl = (blogId) => `/blogs/${blogId}/comments`

export function getComments(blogId, params = {}) {
  return get(getCommentUrl(blogId), {
    page: params.page || 1,
    limit: params.limit || 20,
  })
}

export function createComment(blogId, data) {
  return post(getCommentUrl(blogId), {
    content: data.content,
    ...(data.parent_id ? { parent_id: data.parent_id } : {}),
  })
}

export function updateComment(commentId, content) {
  return patch(`/blogs/comments/${commentId}`, { content })
}

export function deleteComment(commentId) {
  return remove(`/blogs/comments/${commentId}`)
}