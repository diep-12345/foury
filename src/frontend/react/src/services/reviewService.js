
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

export async function uploadReviewImages(reviewId, files) {
    const selectedFiles = Array.from(files || [])

    if (!selectedFiles.length) return null

    const imageUrls = await Promise.all(
        selectedFiles.map(async file => {
            const formData = new FormData()
            formData.append('file', file)

            const response = await upload(
                `/api/upload/image?folder=reviews`,
                formData
            )

            return response.image_url
        })
    )

    return post(`/reviews/${reviewId}/images`, {
        image_urls: imageUrls,
    })
}

export function deleteReview(reviewId) {
    return remove(`/reviews/${reviewId}`)
}

export function getPendingReviews() {
    return get('/reviews/pending')
}

export function getMyReviews() {
    return get('/reviews/my')
}
