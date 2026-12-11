
import { get, post, upload } from './apiClient.js'

export function uploadReturnImages(orderId, files) {
    const formData = new FormData()

    files.forEach(file => {
        formData.append('files', file)
    })

    return upload(
        `/api/orders/${orderId}/returns/images`,
        formData
    )
}

export function createReturnRequest(orderId, data) {
    return post(`/api/orders/${orderId}/returns`, {
        reason: data.reason,
        description: data.description || null,
        image_urls: data.image_urls || [],
        bank_name: data.bank_name || null,
        bank_account_number: data.bank_account_number || null,
        bank_account_name: data.bank_account_name || null
    })
}

export function getMyReturns(params = {}) {
    return get('/api/returns/my', params)
}

export function getReturnDetail(returnId) {
    return get(`/api/returns/${returnId}`)
}
