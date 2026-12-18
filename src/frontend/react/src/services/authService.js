
import { get, post } from './apiClient.js'

export function register(data) {
    return post('/api/auth/register', {
        email: data.email,
        phone: data.phone,
        password: data.password,
        full_name: data.full_name,
    })
}

export function login(data) {
    return post('/api/auth/login', {
        email: data.email,
        password: data.password,
    })
}

export function logout() {
    return post('/api/auth/logout')
}

export function resendVerificationEmail(email) {
    return post('/api/auth/resend-verification', { email })
}

export function verifyEmail(token) {
    return get('/api/auth/verify-email', { token })
}
