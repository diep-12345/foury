import { useEffect, useRef, useState } from 'react'
import { verifyEmail } from '../services/authService.js'

// Xử lý xác nhận email qua ?token= trên URL khi app vừa mở.
// Trước đây đoạn này nằm lẫn trong routes/AppRoutes.jsx cùng toàn bộ
// logic điều hướng trang, nay tách thành một hook riêng.
export default function useEmailVerification() {
    const [notice, setNotice] = useState('')
    const verifyCalled = useRef(false)

    useEffect(() => {
        if (window.location.pathname.replace(/\/+$/, '') === '/reset-password') {
            return
        }

        const token = new URLSearchParams(window.location.search).get('token')

        if (!token || verifyCalled.current) return
        verifyCalled.current = true

        verifyEmail(token)
            .then(() => {
                setNotice('Email đã được xác nhận thành công. Bạn có thể đăng nhập.')
            })
            .catch((error) => {
                setNotice(error.message)
            })
            .finally(() => {
                window.history.replaceState({}, '', window.location.pathname)
            })
    }, [])

    return [notice, setNotice]
}