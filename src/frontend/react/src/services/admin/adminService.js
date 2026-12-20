import { apiRequest, get, post, patch, remove, upload } from '../apiClient.js'

// Dashboard
export const fetchAdminDashboard = (params = {}) => get('/api/admin/dashboard', {
  ...(params.from ? { from: params.from } : {}),
  ...(params.to ? { to: params.to } : {}),
  ...(params.group_by ? { group_by: params.group_by } : {}),
})

// Admin Logs
export const fetchAdminLogs = (params = {}) => get('/api/admin/logs', {
  page: params.page || 1,
  limit: params.limit || 20,
  ...(params.actor_id ? { actor_id: params.actor_id } : {}),
  ...(params.action ? { action: params.action } : {}),
  ...(params.target_table ? { target_table: params.target_table } : {}),
  ...(params.from ? { from: params.from } : {}),
  ...(params.to ? { to: params.to } : {}),
})

// Products (Admin sees ALL products including hidden / out_of_stock)
export const fetchAdminProducts = (params = {}) => get('/api/admin/products', {
  page: params.page || 1,
  limit: params.limit || 20,
  sort: params.sort || 'newest',
  ...(params.keyword ? { keyword: params.keyword } : {}),
  ...(params.category_id ? { category_id: params.category_id } : {}),
  ...(params.status && params.status !== 'all' ? { status: params.status } : {}),
})
export const createAdminProduct = (payload) => post('/api/products', payload)
export const updateAdminProduct = (id, payload) => patch(`/api/products/${id}`, payload)
export const updateAdminProductStatus = (id, status) => patch(`/api/admin/products/${id}/status`, { status })
export const deleteAdminProduct = (id) => remove(`/api/admin/products/${id}`)
export const hideAdminProduct = (id) => remove(`/api/products/${id}`)
export const createAdminVariant = (id, payload) => post(`/api/products/${id}/variants`, payload)
export const addAdminProductImage = (id, payload) => post(`/api/products/${id}/images`, payload)

// Categories (full CRUD + product counts)
export const fetchAdminCategories = () => get('/api/admin/categories')
export const createAdminCategory = (payload) => post('/api/admin/categories', payload)
export const updateAdminCategory = (id, payload) => patch(`/api/admin/categories/${id}`, payload)
export const deleteAdminCategory = (id) => remove(`/api/admin/categories/${id}`)

// Users
export const fetchAdminUsers = (params = {}) => get('/api/admin/users', {
  skip: params.skip ?? 0,
  limit: params.limit ?? 100,
})
export const fetchAdminUsersManage = (params = {}) => get('/api/admin/users/manage', {
  page: params.page || 1,
  limit: params.limit || 20,
  role: params.role || 'all',
  status: params.status || 'all',
  vip: params.vip || 'all',
  sort: params.sort || 'newest',
  ...(params.keyword ? { keyword: params.keyword } : {}),
})
export const updateAdminUserRole = (id, role) => patch(`/api/admin/users/${id}/role`, { role })
export const updateAdminUserStatus = (id, is_active) => patch(`/api/admin/users/${id}/status`, { is_active })
export const updateAdminUserAvatarUrl = (id, avatar_url) => patch(`/api/admin/users/${id}/avatar`, { avatar_url })
export const uploadAdminUserAvatar = (id, file) => {
  const formData = new FormData()
  formData.append('file', file)
  return upload(`/api/admin/users/${id}/avatar`, formData)
}
export const deleteAdminUser = (id) => remove(`/api/admin/users/${id}`)

// Orders
export const fetchAdminOrders = (params = {}) => get('/api/admin/orders', {
  page: params.page || 1,
  limit: params.limit || 20,
  ...(params.status && params.status !== 'all' ? { status: params.status } : {}),
  ...(params.payment_status && params.payment_status !== 'all' ? { payment_status: params.payment_status } : {}),
  ...(params.keyword ? { keyword: params.keyword } : {}),
  ...(params.from ? { from: params.from } : {}),
  ...(params.to ? { to: params.to } : {}),
})
export const fetchAdminOrderDetail = (orderId) => get(`/orders/${orderId}`)
export const updateAdminOrderStatus = (orderId, payload) =>
  patch(`/api/admin/orders/${orderId}/status`, payload)

// Returns & Refunds
export const fetchAdminReturns = (params = {}) => get('/api/admin/returns', {
  page: params.page || 1,
  limit: params.limit || 20,
  ...(params.status && params.status !== 'all' ? { status: params.status } : {}),
  ...(params.processing_status && params.processing_status !== 'all' ? { processing_status: params.processing_status } : {}),
  ...(params.refund_status && params.refund_status !== 'all' ? { refund_status: params.refund_status } : {}),
  ...(params.keyword ? { keyword: params.keyword } : {}),
  ...(params.from ? { from: params.from } : {}),
  ...(params.to ? { to: params.to } : {}),
})
export const fetchAdminReturnDetail = (returnId) => get(`/returns/${returnId}`)
export const decideAdminReturn = (returnId, payload) =>
  patch(`/admin/returns/${returnId}/decision`, payload)
export const updateAdminReturnStatus = (returnId, payload) =>
  patch(`/admin/returns/${returnId}/status`, payload)
export const recordAdminRefund = (returnId, payload) =>
  post(`/admin/returns/${returnId}/refund`, payload)

// Blogs (admin sees ALL statuses: published / pending / rejected / hidden)
export const fetchAdminBlogs = (params = {}) => get('/api/admin/blogs', {
  page: params.page || 1,
  limit: params.limit || 20,
  ...(params.keyword ? { keyword: params.keyword } : {}),
  ...(params.author_id ? { author_id: params.author_id } : {}),
  ...(params.status && params.status !== 'all' ? { status: params.status } : {}),
  ...(params.from ? { from: params.from } : {}),
  ...(params.to ? { to: params.to } : {}),
})
export const fetchAdminBlogAuthors = () => get('/api/admin/blogs/authors')
export const updateAdminBlogStatus = (blogId, status) => patch(`/api/admin/blogs/${blogId}/status`, { status })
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
export const deleteAdminBlog = (blogId) => remove(`/api/admin/blogs/${blogId}`)

// Reviews (admin sees ALL reviews across ALL products, newest first)
export const fetchAdminReviews = (params = {}) => get('/api/admin/reviews', {
  page: params.page || 1,
  limit: params.limit || 20,
  sort: params.sort || 'newest',
  ...(params.product_id ? { product_id: params.product_id } : {}),
  ...(params.rating ? { rating: params.rating } : {}),
  ...(params.status && params.status !== 'all' ? { status: params.status } : {}),
  ...(params.keyword ? { keyword: params.keyword } : {}),
  ...(params.from ? { from: params.from } : {}),
  ...(params.to ? { to: params.to } : {}),
})
export const updateAdminReviewStatus = (reviewId, status) =>
  patch(`/api/admin/reviews/${reviewId}/status`, { status })
export const fetchProductReviewsAdmin = (productId, params = {}) =>
  get(`/products/${productId}/reviews`, {
    page: params.page || 1,
    limit: params.limit || 50,
    sort: params.sort || 'newest',
  })
export const deleteAdminReview = (reviewId) => remove(`/reviews/${reviewId}`)
