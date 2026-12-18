import { apiRequest, get, post, patch, remove, upload } from '../apiClient.js'

// Dashboard
export const fetchAdminDashboard = (params = {}) => get('/api/admin/dashboard', {
  ...(params.from ? { from: params.from } : {}),
  ...(params.to ? { to: params.to } : {}),
})

// Admin Logs
export const fetchAdminLogs = (params = {}) => get('/api/admin/logs', {
  page: params.page || 1,
  limit: params.limit || 20,
  ...(params.actor_id ? { actor_id: params.actor_id } : {}),
  ...(params.action ? { action: params.action } : {}),
  ...(params.from ? { from: params.from } : {}),
  ...(params.to ? { to: params.to } : {}),
})

// Products
export const fetchAdminProducts = (params = {}) => get('/api/products', {
  page: params.page || 1,
  limit: params.limit || 100,
  sort: 'newest',
})
export const createAdminProduct = (payload) => post('/api/products', payload)
export const updateAdminProduct = (id, payload) => patch(`/api/products/${id}`, payload)
export const hideAdminProduct = (id) => remove(`/api/products/${id}`)
export const createAdminVariant = (id, payload) => post(`/api/products/${id}/variants`, payload)

// Categories
export const fetchAdminCategories = () => get('/api/categories', { active: false })

// Users
export const fetchAdminUsers = (params = {}) => get('/api/admin/users', {
  skip: params.skip ?? 0,
  limit: params.limit ?? 100,
})
export const updateAdminUserRole = (id, role) => patch(`/api/admin/users/${id}/role`, { role })

// Orders
export const fetchAdminOrderDetail = (orderId) => get(`/orders/${orderId}`)
export const updateAdminOrderStatus = (orderId, payload) =>
  patch(`/api/admin/orders/${orderId}/status`, payload)

// Returns & Refunds
export const fetchAdminReturnDetail = (returnId) => get(`/returns/${returnId}`)
export const decideAdminReturn = (returnId, payload) =>
  patch(`/admin/returns/${returnId}/decision`, payload)
export const updateAdminReturnStatus = (returnId, payload) =>
  patch(`/admin/returns/${returnId}/status`, payload)
export const recordAdminRefund = (returnId, payload) =>
  post(`/admin/returns/${returnId}/refund`, payload)

// Blogs (FormData theo backend)
export const fetchAdminBlogs = (params = {}) => get('/blogs', {
  page: params.page || 1,
  limit: params.limit || 20,
  ...(params.keyword ? { keyword: params.keyword } : {}),
})
export const createAdminBlog = ({ title, content, coverImageFile }) => {
  const formData = new FormData()
  formData.append('title', title)
  formData.append('content', content)
  if (coverImageFile) formData.append('cover_image', coverImageFile)
  return upload('/blogs', formData)
}

export const updateAdminBlog = (blogId, { title, content, coverImageFile, removeCoverImage = false }) => {
  const formData = new FormData()
  if (title !== undefined) formData.append('title', title)
  if (content !== undefined) formData.append('content', content)
  if (coverImageFile) formData.append('cover_image', coverImageFile)
  formData.append('remove_cover_image', String(removeCoverImage))
  return apiRequest(`/blogs/${blogId}`, {
    method: 'PATCH',
    body: formData,
  })
}
export const deleteAdminBlog = (blogId) => remove(`/blogs/${blogId}`)

// Reviews
export const fetchProductReviewsAdmin = (productId, params = {}) =>
  get(`/products/${productId}/reviews`, {
    page: params.page || 1,
    limit: params.limit || 50,
    sort: params.sort || 'newest',
  })
export const deleteAdminReview = (reviewId) => remove(`/reviews/${reviewId}`)