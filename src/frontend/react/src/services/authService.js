// Quản lý API xác thực tài khoản
import { get, post } from './apiClient.js'


export function register(data) {
    return post(`/api/auth/register`, data)
}

// credentials: { identifier, password } — identifier là email hoặc số điện thoại
export function login(credentials) {
    return post(`/api/auth/login`, credentials)
}

export function logout() {
    return post(`/api/auth/logout`)
}

export function resendVerificationEmail(email) {
    return post(`/api/auth/resend-verification`, { email })
}

export function verifyEmail(token) {
    return get(`/api/auth/verify-email`, { token })
}
