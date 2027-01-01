import { useState } from 'react'
import { useAuth } from '../../../hooks/useAuth.js'
import Button from '../../common/Button.jsx'

export default function ForgotPasswordForm({ email, onRequested }) {
    const { forgotPassword } = useAuth()
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)

    async function handleSubmit(event) {
        event.preventDefault()
        setError('')
        setLoading(true)

        try {
            const response = await forgotPassword(email)

            onRequested(
                response?.message ||
                response?.data?.message ||
                'Yêu cầu đã được xử lý.'
            )
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                err.response?.data?.message ||
                err.message ||
                'Không thể gửi yêu cầu đặt lại mật khẩu.'
            )
        } finally {
            setLoading(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="auth-form">
            {error && <p className="form-error">{error}</p>}

            <Button
                type="submit"
                loading={loading}
                loadingText="Đang gửi..."
                className="full-button"
            >
                Gửi yêu cầu
            </Button>
        </form>
    )
}