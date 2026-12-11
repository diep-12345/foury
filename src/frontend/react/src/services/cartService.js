
import { get, post, patch, remove } from './apiClient.js'

export function getCart() {
    return get('/api/cart')
}

export function addCartItem(variantId, quantity = 1) {
    return post('/api/cart/items', {
        variant_id: Number(variantId),
        quantity: Number(quantity),
    })
}

export function updateCartItem(itemId, quantity) {
    return patch(`/api/cart/items/${itemId}`, {
        quantity: Number(quantity),
    })
}

export function removeCartItem(itemId) {
    return remove(`/api/cart/items/${itemId}`)
}

export function clearRemoteCart() {
    return remove('/api/cart/clear')
}
