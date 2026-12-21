import { useState } from 'react'
import { useAuth } from '../../../hooks/useAuth.js'
import Input from '../../common/Input.jsx'
import Button from '../../common/Button.jsx'

// Form quên mật khẩu — tách riêng khỏi AuthModal để mỗi file chỉ làm một việc.
export default function ForgotPasswordForm({ onRequested }) {
    const { forgotPassword } = useAuth()
    const [email, setEmail] = useState('')
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)

    async function handleSubmit(event) {
        event.preventDefault()
        setError('')
        setLoading(true)

        try {
            await forgotPassword(email)
            onRequested('Yêu cầu đặt lại mật khẩu đã được gửi. Vui lòng kiểm tra email.')
        } catch (err) {
            setError(err.message || 'Không thể gửi yêu cầu đặt lại mật khẩu')
        } finally {
            setLoading(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="auth-form">
            <Input
                label="Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
            />

            {error && <p className="form-error">{error}</p>}

            <Button type="submit" loading={loading} loadingText="Đang gửi..." className="full-button">
                Gửi yêu cầu
            </Button>
        </form>
    )
}
