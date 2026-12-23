
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''
const TOKEN_KEY = 'foury-token'

export function setAuthToken(token) {
    if (token) {
        localStorage.setItem(TOKEN_KEY, token)
    } else {
        clearAuthToken()
    }
}

export function clearAuthToken() {
    localStorage.removeItem(TOKEN_KEY)
}

export function getAuthToken() {
    return localStorage.getItem(TOKEN_KEY)
}

export function resolveMediaUrl(url) {
    if (!url) return url
    if (/^(https?:|data:)/i.test(url)) return url
    return `${API_BASE_URL}${url}`
}

function extractErrorMessage(data) {
    if (typeof data === 'string' && data) return data

    if (data && typeof data === 'object') {
        const list = Array.isArray(data.errors)
            ? data.errors
            : Array.isArray(data.detail)
                ? data.detail
                : []

        if (list.length > 0) {
            const first = list[0]
            const field = Array.isArray(first.loc)
                ? first.loc[first.loc.length - 1]
                : ''

            return field ? `${field}: ${first.msg}` : first.msg
        }

        const detail = data.detail || data.message
        if (typeof detail === 'string') return detail
    }

    return 'Đã xảy ra lỗi. Vui lòng thử lại.'
}

export async function apiRequest(endpoint, options = {}) {
    const headers = { ...options.headers }
    const token = getAuthToken()
    const isFormData = options.body instanceof FormData

    if (options.body !== undefined && !isFormData) {
        headers['Content-Type'] = 'application/json'
    }

    if (isFormData) {
        delete headers['Content-Type']
    }

    if (token) {
        headers.Authorization = `Bearer ${token}`
    }

    let response

    try {
        response = await fetch(`${API_BASE_URL}${endpoint}`, {
            ...options,
            headers,
        })
    } catch {
        throw new Error('Không kết nối được máy chủ. Vui lòng kiểm tra Backend đã chạy chưa.')
    }

    if (response.status === 204) return null

    const contentType = response.headers.get('content-type') || ''
    const isJson = contentType.includes('application/json')

    if (response.ok && !isJson) {
        throw new Error(`Phản hồi không phải JSON từ ${endpoint}. Kiểm tra đường dẫn API và proxy.`)
    }

    const data = isJson ? await response.json() : await response.text()

    if (!response.ok) {
        const error = new Error(extractErrorMessage(data))
        error.status = response.status

        if (response.status === 401 && token) {
            window.dispatchEvent(new CustomEvent('foury:unauthorized'))
        }

        throw error
    }

    return data
}

function createBody(body) {
    if (body === undefined) return undefined
    return body instanceof FormData ? body : JSON.stringify(body)
}

export function get(endpoint, params = {}, options = {}) {
    const query = new URLSearchParams()

    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
            query.set(key, value)
        }
    })

    const suffix = query.toString()

    return apiRequest(`${endpoint}${suffix ? `?${suffix}` : ''}`, options)
}

export function post(endpoint, body, options = {}) {
    return apiRequest(endpoint, {
        ...options,
        method: 'POST',
        body: createBody(body),
    })
}

export function put(endpoint, body, options = {}) {
    return apiRequest(endpoint, {
        ...options,
        method: 'PUT',
        body: createBody(body),
    })
}

export function patch(endpoint, body, options = {}) {
    return apiRequest(endpoint, {
        ...options,
        method: 'PATCH',
        body: createBody(body),
    })
}

export function remove(endpoint, options = {}) {
    return apiRequest(endpoint, {
        ...options,
        method: 'DELETE',
    })
}

export function upload(endpoint, formData, options = {}) {
    return apiRequest(endpoint, {
        ...options,
        method: options.method || 'POST',
        body: formData,
    })
}
