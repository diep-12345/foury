import { post } from './apiClient.js'

export function recordProductView(productId) {
    return post(`/api/products/${productId}/view`)
}

export function recordInteractionIntent(
    interactionType,
    productIds
) {
    return post('/api/products/intents', {
        interaction_type: interactionType,
        product_ids: productIds,
    })
}
