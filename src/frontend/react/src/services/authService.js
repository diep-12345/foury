import { get, post } from './apiClient.js'

const BASE_URL = '/api/auth'

export function register(data) {
    return post(`${BASE_URL}/register`, {
        full_name: data.full_name,
        email: data.identifier || data.email,
        phone: data.phone,
        password: data.password,
    })
}

export function verifyEmail(token) {
    return get(`${BASE_URL}/verify-email`, { token })
}

export function resendVerificationEmail(email) {
    return post(`${BASE_URL}/resend-verification`, { email })
}

export function login(data) {
    return post(`${BASE_URL}/login`, {
        email: data.identifier || data.email,
        password: data.password,
    })
}

export function logout() {
    return post(`${BASE_URL}/logout`)
}

export function forgotPassword(email) {
    return post(`${BASE_URL}/forgot-password`, { email })
}

export function resetPassword(data) {
    return post(`${BASE_URL}/reset-password`, {
        token: data.token,
        new_password: data.new_password,
    })
}