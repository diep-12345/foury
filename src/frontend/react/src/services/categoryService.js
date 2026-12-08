// Quản lý API danh mục sản phẩm
import { get } from './apiClient.js'

export function getCategories(active = true) {
    return get('/api/categories', { active })
}