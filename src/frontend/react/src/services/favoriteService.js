import { get, post, remove } from './apiClient.js'

export function getFavorites(params = {}) {
    return get('/api/products/favorites/me', params)
}

export function addFavorite(productId) {
    return post(`/api/products/${productId}/favorite`)
}

export function removeFavorite(productId) {
    return remove(`/api/products/${productId}/favorite`)
}
