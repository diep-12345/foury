import { useState } from 'react'
import { useAuth } from '../../../hooks/useAuth.js'
import Button from '../../common/Button.jsx'

export default function ForgotPasswordForm({ email, onRequested }) {
    const { forgotPassword } = useAuth()
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)
    const [sent, setSent] = useState(false)

    async function handleSubmit(event) {
        event.preventDefault()
        setError('')
        setSent(false)
        setLoading(true)

        try {
            const response = await forgotPassword(email)

            setSent(true)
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
        <form onSubmit={handleSubmit} className="auth-form foury-forgot-form">
            {error && <p className="form-error">{error}</p>}

            <div className="foury-forgot-action">
                <Button
                    type="submit"
                    loading={loading}
                    loadingText="Đang gửi..."
                    className={`full-button foury-forgot-button${sent ? ' is-sent' : ''}`}
                    disabled={sent}
                >
                    {sent ? (
                        <span className="foury-forgot-sent-label">
                            <i className="fa-regular fa-envelope-open" aria-hidden="true" />
                            Đã gửi thư khôi phục
                        </span>
                    ) : (
                        'Gửi yêu cầu'
                    )}
                </Button>

                {sent && (
                    <span className="foury-mail-fly" aria-hidden="true">
                        <span className="foury-mail-fly-flap" />
                    </span>
                )}
            </div>
        </form>
    )
}