
import { get, post, patch, remove } from './apiClient.js'

const BASE_URL = '/api/products'

export function getProducts(params = {}) {
    return get(BASE_URL, {
        keyword: params.keyword,
        category_id: params.category_id,
        min_price: params.min_price,
        max_price: params.max_price,
        size: params.size,
        color: params.color,
        sort: params.sort || 'newest',
        exclude_ids: params.exclude_ids?.length
            ? params.exclude_ids.join(',')
            : undefined,
        page: params.page || 1,
        limit: params.limit || 12,
    })
}

export function getProductDetail(productId) {
  return get(`/api/products/${productId}`)
}

export function createProduct(data) {
  return post('/api/products', {
    name: data.name,
    description: data.description,
    category_id: Number(data.category_id),
    base_price: Number(data.base_price),
    sale_price: data.sale_price === '' || data.sale_price == null
    ? null
    : Number(data.sale_price),
    images: data.images || [],
    variants: (data.variants || []).map((variant) => ({
      size: variant.size,
      color: variant.color,
      sku: variant.sku,
      stock_quantity: Number(variant.stock_quantity || 0),
    })),
  })
}

export function updateProduct(productId, data) {
    const body = {}

    if (data.name !== undefined) body.name = data.name
    if (data.description !== undefined) body.description = data.description
    if (data.category_id !== undefined) {
        body.category_id = Number(data.category_id)
    }
    if (data.base_price !== undefined) {
        body.base_price = Number(data.base_price)
    }
    if (data.sale_price !== undefined) {
        body.sale_price = data.sale_price === ''
            ? null
            : Number(data.sale_price)
    }
    if (data.status !== undefined) body.status = data.status

    return patch(`${BASE_URL}/${productId}`, body)
}

export function deleteProduct(productId) {
    return remove(`${BASE_URL}/${productId}`)
}

export function createVariant(productId, data) {
    return post(`${BASE_URL}/${productId}/variants`, {
        size: data.size,
        color: data.color,
        sku: data.sku,
        stock_quantity: Number(data.stock_quantity ?? data.stock ?? 0),
    })
}

export function addProductImage(productId, data) {
    return post(`${BASE_URL}/${productId}/images`, {
        image_url: data.image_url,
        is_primary: Boolean(data.is_primary),
        color: data.color || null,
    })
}
