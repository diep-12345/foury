
import { get } from './apiClient.js'

export function getCategories(active = true) {
    return get('/api/categories', { active })
}
