import { useRef, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext.jsx'
import ForgotPasswordForm from '../shop/auth/ForgotPasswordForm.jsx'
import '../../styles/Auth.css'

export default function AuthModal({ open, onClose }) {
    const { login, register } = useAuth()

    const [mode, setMode] = useState('login')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [lastName, setLastName] = useState('')
    const [firstName, setFirstName] = useState('')
    const [phone, setPhone] = useState('')
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [loading, setLoading] = useState(false)
    const [showPassword, setShowPassword] = useState(false)
    const [showConfirmPassword, setShowConfirmPassword] = useState(false)

    const backdropPointerDown = useRef(false)

    if (!open) return null

    function closeModal() {
        setMode('login')
        setError('')
        setNotice('')
        setEmail('')
        setPassword('')
        setConfirmPassword('')
        setShowPassword(false)
        setShowConfirmPassword(false)
        onClose()
    }

    function switchMode(nextMode) {
        setMode(nextMode)
        setError('')
        setNotice('')
        setPassword('')
        setConfirmPassword('')
        setShowPassword(false)
        setShowConfirmPassword(false)
    }

    function handleBackdropPointerDown(e) {
        backdropPointerDown.current = e.target === e.currentTarget
    }

    function handleBackdropPointerUp(e) {
        const startedOnBackdrop = backdropPointerDown.current
        const endedOnBackdrop = e.target === e.currentTarget

        backdropPointerDown.current = false

        if (startedOnBackdrop && endedOnBackdrop) {
            closeModal()
        }
    }

    async function handleSubmit(e) {
        e.preventDefault()
        setError('')
        setNotice('')

        if (mode === 'register') {
            if (password.length < 8) {
                setError('Mật khẩu phải có ít nhất 8 ký tự.')
                return
            }

            if (password !== confirmPassword) {
                setError('Mật khẩu xác nhận không khớp.')
                return
            }
        }

        setLoading(true)

        try {
            if (mode === 'login') {
                await login({ email, password })
                setEmail('')
                setPassword('')
                alert('Đăng nhập thành công!')
                closeModal()
            } else if (mode === 'register') {
                await register({
                    full_name: `${lastName.trim()} ${firstName.trim()}`.trim(),
                    email,
                    phone,
                    password,
                })

                setNotice('Đăng ký thành công. Vui lòng kiểm tra email để xác nhận tài khoản.')
                setPassword('')
                setConfirmPassword('')
            }
        } catch (err) {
            const fallback = mode === 'login'
                ? 'Đăng nhập thất bại'
                : 'Đăng ký thất bại'

            setError(
                err.response?.data?.detail ||
                err.response?.data?.message ||
                err.message ||
                fallback
            )
        } finally {
            setLoading(false)
        }
    }

    return (
        <div
            className="foury-auth-backdrop"
            onPointerDown={handleBackdropPointerDown}
            onPointerUp={handleBackdropPointerUp}
            onPointerCancel={() => {
                backdropPointerDown.current = false
            }}
        >
            <div
                className="foury-auth-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="foury-auth-title"
            >
                <button
                    type="button"
                    className="foury-auth-close"
                    onClick={closeModal}
                    aria-label="Đóng"
                >
                    ×
                </button>

                <div className="foury-auth-brand">
                    <span />
                    FOURY ACCOUNT
                    <span />
                </div>

                <div className="foury-auth-heading">
                    <p className="foury-auth-overline">
                        {mode === 'login'
                            ? 'WELCOME BACK'
                            : mode === 'register'
                                ? 'JOIN OUR WORLD'
                                : 'ACCOUNT RECOVERY'}
                    </p>

                    <h2 id="foury-auth-title">
                        {mode === 'login'
                            ? 'Chào mừng bạn trở lại.'
                            : mode === 'register'
                                ? 'Tạo tài khoản mới.'
                                : 'Khôi phục mật khẩu.'}
                    </h2>

                    <p>
                        {mode === 'login'
                            ? 'Đăng nhập để tiếp tục khám phá phong cách của bạn.'
                            : mode === 'register'
                                ? 'Trở thành một phần trong thế giới thời trang Foury.'
                                : 'Nhập địa chỉ email để nhận hướng dẫn đặt lại mật khẩu.'}
                    </p>
                </div>

                {mode === 'forgot' ? (
                    <div className="foury-auth-form">
                        <label className="foury-auth-field">
                            <span>Email</span>
                            <input
                                type="email"
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                                placeholder="example@email.com"
                                required
                                autoComplete="email"
                            />
                        </label>

                        <ForgotPasswordForm
                            email={email}
                            onRequested={message => {
                                setNotice(message)
                                setError('')
                            }}
                        />

                        {notice && (
                            <p className="foury-auth-message success">
                                {notice}
                            </p>
                        )}
                    </div>
                ) : (
                    <form className="foury-auth-form" onSubmit={handleSubmit}>
                        {mode === 'register' && (
                            <div className="foury-auth-row">
                                <label className="foury-auth-field">
                                    <span>Họ</span>
                                    <input
                                        type="text"
                                        value={lastName}
                                        onChange={e => setLastName(e.target.value)}
                                        placeholder="Nguyễn"
                                        required
                                        autoComplete="family-name"
                                    />
                                </label>

                                <label className="foury-auth-field">
                                    <span>Tên</span>
                                    <input
                                        type="text"
                                        value={firstName}
                                        onChange={e => setFirstName(e.target.value)}
                                        placeholder="An"
                                        required
                                        autoComplete="given-name"
                                    />
                                </label>
                            </div>
                        )}

                        <label className="foury-auth-field">
                            <span>Email</span>
                            <input
                                type="email"
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                                placeholder="example@email.com"
                                required
                                autoComplete="email"
                            />
                        </label>

                        {mode === 'register' && (
                            <label className="foury-auth-field">
                                <span>Số điện thoại</span>
                                <input
                                    type="tel"
                                    value={phone}
                                    onChange={e => setPhone(e.target.value)}
                                    placeholder="Nhập số điện thoại"
                                    pattern="(03|05|07|08|09)[0-9]{8}"
                                    required
                                    autoComplete="tel"
                                />
                                <small>Dùng để đăng nhập và nhận hàng.</small>
                            </label>
                        )}

                        <label className="foury-auth-field foury-auth-password">
                            <span>Mật khẩu</span>
                            <div className="foury-auth-input-wrap">
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={e => setPassword(e.target.value)}
                                    placeholder="Nhập mật khẩu"
                                    minLength={mode === 'register' ? 8 : undefined}
                                    required
                                    autoComplete={mode === 'register'
                                        ? 'new-password'
                                        : 'current-password'}
                                />

                                <button
                                    type="button"
                                    onClick={() => setShowPassword(v => !v)}
                                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                                >
                                    <i className={showPassword
                                        ? 'fa-solid fa-eye-slash'
                                        : 'fa-solid fa-eye'} />
                                </button>
                            </div>
                        </label>

                        {mode === 'register' && (
                            <>
                                <p className="foury-auth-hint">
                                    • Mật khẩu cần có ít nhất 8 ký tự.
                                </p>
                                <p className="foury-auth-hint2">
                                    • Bao gồm chữ hoa, chữ thường, số và ký tự đặc biệt.
                                </p>
                            </>
                        )}

                        {mode === 'register' && (
                            <label className="foury-auth-field foury-auth-password">
                                <span>Xác nhận mật khẩu</span>
                                <div className="foury-auth-input-wrap">
                                    <input
                                        type={showConfirmPassword ? 'text' : 'password'}
                                        value={confirmPassword}
                                        onChange={e => setConfirmPassword(e.target.value)}
                                        placeholder="Nhập lại mật khẩu"
                                        required
                                        autoComplete="new-password"
                                    />

                                    <button
                                        type="button"
                                        onClick={() => setShowConfirmPassword(v => !v)}
                                        aria-label={showConfirmPassword
                                            ? 'Ẩn mật khẩu'
                                            : 'Hiện mật khẩu'}
                                    >
                                        <i className={showConfirmPassword
                                            ? 'fa-solid fa-eye-slash'
                                            : 'fa-solid fa-eye'} />
                                    </button>
                                </div>
                            </label>
                        )}

                        {mode === 'login' && (
                            <div className="foury-auth-forgot">
                                <button
                                    type="button"
                                    onClick={() => switchMode('forgot')}
                                >
                                    Quên mật khẩu?
                                </button>
                            </div>
                        )}

                        {error && (
                            <p className="foury-auth-message error">
                                {error}
                            </p>
                        )}

                        {notice && (
                            <p className="foury-auth-message success">
                                {notice}
                            </p>
                        )}

                        <button
                            type="submit"
                            className="foury-auth-submit"
                            disabled={loading}
                        >
                            {loading
                                ? 'Vui lòng chờ...'
                                : mode === 'login'
                                    ? 'Đăng nhập'
                                    : 'Tạo tài khoản'}
                        </button>
                    </form>
                )}

                <div className="foury-auth-switch">
                    {mode === 'login' && (
                        <p>
                            Bạn chưa có tài khoản?
                            <button
                                type="button"
                                onClick={() => switchMode('register')}
                            >
                                Đăng ký ngay
                            </button>
                        </p>
                    )}

                    {mode === 'register' && (
                        <p>
                            Đã có tài khoản?
                            <button
                                type="button"
                                onClick={() => switchMode('login')}
                            >
                                Đăng nhập ngay
                            </button>
                        </p>
                    )}

                    {mode === 'forgot' && (
                        <p>
                            Nhớ lại mật khẩu?
                            <button
                                type="button"
                                onClick={() => switchMode('login')}
                            >
                                Quay lại đăng nhập
                            </button>
                        </p>
                    )}
                </div>

                <div className="foury-auth-decoration">
                    <span>✳</span>
                    <span>F</span>
                    <span>✳</span>
                </div>
            </div>
        </div>
    )
}
