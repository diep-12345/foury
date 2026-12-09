// API sản phẩm: danh sách, chi tiết, CRUD (admin), biến thể, ảnh
import { get, post, patch, remove, upload } from './apiClient.js'

const BASE_URL = '/api/products'


// Danh sách + tìm kiếm/lọc (public)
export function getProducts(params = {}) {
    return get(`/api/products`, {
        keyword: params.keyword,
        category_id: params.category_id,
        min_price: params.min_price,
        max_price: params.max_price,
        size: params.size,
        color: params.color,
        sort: params.sort,
        page: params.page || 1,
        limit: params.limit || 12,
    })
}

// Chi tiết: product, variants, images, rating_summary (public)
export function getProductDetail(productId) {
    return get(`/api/products/${productId}`)
}

// Các hàm dưới đây cần quyền admin
export function createProduct(data) {
    return post(BASE_URL, {
        name: data.name,
        description: data.description,
        category_id: Number(data.category_id),
        price: Number(data.price),
        images: data.images || [],
        variants: data.variants || [],
    })
}

// PATCH: chỉ gửi trường nào có giá trị, không ghi đè trường không gửi
export function updateProduct(productId, data) {
    const body = {}
    if (data.name !== undefined) body.name = data.name
    if (data.description !== undefined) body.description = data.description
    if (data.category_id !== undefined) body.category_id = Number(data.category_id)
    if (data.price !== undefined) body.price = Number(data.price)
    return patch(`/api/products/${productId}`, body)
}

// Ẩn/ngừng bán (soft delete), trả 204
export function deleteProduct(productId) {
    return remove(`/api/products/${productId}`)
}

export function createVariant(productId, data) {
    return post(`/api/products/${productId}/variants`, {
        size: data.size,
        color: data.color,
        sku: data.sku,
        stock: Number(data.stock),
    })
}

export function uploadProductImages(productId, files) {
    const formData = new FormData()

    Array.from(files).forEach((file) => {
        formData.append('files', file)
    })

    return upload(`/api/products/${productId}/images`, formData)
}