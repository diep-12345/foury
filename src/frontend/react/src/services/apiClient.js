// khai báo cấu hình chung cho việc gọi API từ Frontend React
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

// Ảnh upload (vd /uploads/reviews/x.jpg) nằm ở Backend; khi deploy khác domain cần ghép base URL
export function resolveMediaUrl(url) {
    if (!url) return url
    if (/^(https?:|data:)/i.test(url)) return url
    return `${API_BASE_URL}${url}`
}

// Lấy thông báo lỗi dễ hiểu từ phản hồi của Backend
// (Backend trả {success:false, message, errors?} hoặc {detail})
function extractErrorMessage(data) {
    if (typeof data === 'string' && data) return data

    if (data && typeof data === 'object') {
        // Lỗi 422 của FastAPI: detail là mảng, Backend tự định dạng thì dùng errors
        const list = Array.isArray(data.errors)
            ? data.errors
            : Array.isArray(data.detail)
                ? data.detail
                : []

        if (list.length > 0) {
            const first = list[0]
            const field = Array.isArray(first.loc) ? first.loc[first.loc.length - 1] : ''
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

    // Nếu gọi nhầm đường dẫn không có proxy, Vite trả về index.html (text/html) với mã 200.
    // Báo lỗi rõ ràng thay vì để các component nhận về một chuỗi HTML.
    if (response.ok && !isJson) {
        throw new Error(`Phản hồi không phải JSON từ ${endpoint}. Kiểm tra đường dẫn API và proxy.`)
    }

    const data = isJson ? await response.json() : await response.text()

    if (!response.ok) {
        const error = new Error(extractErrorMessage(data))
        error.status = response.status

        // Token hết hạn/bị thu hồi: báo cho AuthContext đăng xuất
        if (response.status === 401 && token) {
            window.dispatchEvent(new CustomEvent('foury:unauthorized'))
        }

        throw error
    }

    return data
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
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
}

export function put(endpoint, body, options = {}) {
    return apiRequest(endpoint, {
        ...options,
        method: 'PUT',
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
}

export function patch(endpoint, body, options = {}) {
    return apiRequest(endpoint, {
        ...options,
        method: 'PATCH',
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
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