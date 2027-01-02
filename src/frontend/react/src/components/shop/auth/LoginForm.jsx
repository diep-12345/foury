import { useState } from 'react'
import { useAuth } from '../../../hooks/useAuth.js'
import Input from '../../common/Input.jsx'
import Button from '../../common/Button.jsx'

// Form đăng nhập — tách riêng khỏi AuthModal để mỗi file chỉ làm một việc.
export default function LoginForm({ onLoggedIn, onForgotPassword }) {
    const { login } = useAuth()
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)

    async function handleSubmit(event) {
        event.preventDefault()
        setError('')
        setLoading(true)

        try {
            await login({ email, password })
            alert('Đăng nhập thành công!')
            onLoggedIn()
        } catch (err) {
            setError(err.message || 'Đăng nhập thất bại')

            if (err.status === 423) {
                setError('Tài khoản tạm khóa do nhập sai mật khẩu 5 lần. Vui lòng dùng Quên mật khẩu để đặt lại.')
                onForgotPassword()
            }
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

            <label className="password-field">
                Mật khẩu
                <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                />
                <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                    <i className={showPassword ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye'} />
                </button>
            </label>

            {error && <p className="form-error">{error}</p>}

            <Button type="submit" loading={loading} loadingText="Đang đăng nhập..." className="full-button">
                Đăng nhập
            </Button>

            <div className="forgot-password-link">
                <button type="button" className="text-button" onClick={onForgotPassword}>
                    Quên mật khẩu?
                </button>
            </div>
        </form>
    )
}
