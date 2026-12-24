
import { get, post, patch, remove, upload } from './apiClient.js'

export function getProductReviews(productId, params = {}) {
    return get(`/products/${productId}/reviews`, params)
}

export function createReview(productId, data) {
    return post(`/products/${productId}/reviews`, data)
}

export function updateReview(reviewId, data) {
    return patch(`/reviews/${reviewId}`, data)
}

export function uploadReviewImages(reviewId, files) {
    const formData = new FormData()

    Array.from(files).forEach(file => {
        formData.append('files', file)
    })

    return upload(`/reviews/${reviewId}/images`, formData)
}

export function deleteReview(reviewId) {
    return remove(`/reviews/${reviewId}`)
}

export function getMyReviews(params = {}) {
    return get('/reviews/my', params)
}
