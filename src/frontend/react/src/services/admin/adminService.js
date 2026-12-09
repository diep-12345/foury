import { get, post, patch, remove } from '../apiClient.js'

export const fetchAdminProducts = (params = {}) => get('/api/products', {
  page: params.page || 1,
  limit: params.limit || 100,
  sort: 'newest',
})

export const createAdminProduct = (payload) => post('/api/products', payload)
export const updateAdminProduct = (id, payload) => patch(`/api/products/${id}`, payload)
export const hideAdminProduct = (id) => remove(`/api/products/${id}`)
export const createAdminVariant = (id, payload) => post(`/api/products/${id}/variants`, payload)
export const fetchAdminUsers = (params = {}) => get('/api/admin/users', {
  skip: params.skip ?? 0,
  limit: params.limit ?? 100,
})
export const updateAdminUserRole = (id, role) => patch(`/api/admin/users/${id}/role`, { role })
export const fetchAdminCategories = () => get('/api/categories', { active: true })
