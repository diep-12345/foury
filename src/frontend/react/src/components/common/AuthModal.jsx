import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext.jsx'
import ForgotPasswordForm from '../shop/auth/ForgotPasswordForm.jsx'
import AuthCat from './AuthCat.jsx'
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
    const [shaking, setShaking] = useState(false)
    const [notice, setNotice] = useState('')
    const [loading, setLoading] = useState(false)
    const [showPassword, setShowPassword] = useState(false)
    const [showConfirmPassword, setShowConfirmPassword] = useState(false)
    const [sealed, setSealed] = useState(false)
    const [focusedField, setFocusedField] = useState('idle')
    const [lookLength, setLookLength] = useState(0)

    const backdropPointerDown = useRef(false)
    const closeTimerRef = useRef(null)
    const shakeTimerRef = useRef(null)

    useEffect(() => {
        return () => {
            if (closeTimerRef.current) {
                window.clearTimeout(closeTimerRef.current)
            }
            if (shakeTimerRef.current) {
                window.clearTimeout(shakeTimerRef.current)
            }
        }
    }, [])

    if (!open) return null

    function triggerError(message) {
        setError(message)
        setShaking(false)
        if (shakeTimerRef.current) {
            window.clearTimeout(shakeTimerRef.current)
        }
        window.requestAnimationFrame(() => {
            setShaking(true)
            shakeTimerRef.current = window.setTimeout(() => {
                setShaking(false)
            }, 420)
        })
    }

    function closeModal() {
        if (closeTimerRef.current) {
            window.clearTimeout(closeTimerRef.current)
            closeTimerRef.current = null
        }
        setSealed(false)
        setFocusedField('idle')
        setLookLength(0)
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
        setFocusedField('idle')
        setLookLength(0)
    }

    const catState = (() => {
        if (sealed || (notice && mode === 'register')) return 'happy'
        if (error) return 'error'
        if (focusedField === 'password') return showPassword ? 'peek' : 'cover'
        if (focusedField === 'confirm') return showConfirmPassword ? 'peek' : 'cover'
        if ((showPassword || showConfirmPassword) && mode !== 'forgot') return 'peek'
        if (focusedField === 'text') return 'watching'
        return 'idle'
    })()

    const lookOffset = -4.2 + Math.min(lookLength, 28) * 0.3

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
                triggerError('Mật khẩu phải có ít nhất 8 ký tự.')
                return
            }

            if (password !== confirmPassword) {
                triggerError('Mật khẩu xác nhận không khớp.')
                return
            }
        }

        setLoading(true)

        try {
            if (mode === 'login') {
                await login({ email, password })
                setEmail('')
                setPassword('')
                setSealed(true)
                closeTimerRef.current = window.setTimeout(() => {
                    closeModal()
                }, 950)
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

            triggerError(
                err.response?.data?.detail ||
                err.response?.data?.message ||
                err.message ||
                fallback
            )
        } finally {
            setLoading(false)
        }
    }

    const ambientMode = catState === 'cover'
        ? 'is-dimmed'
        : catState === 'peek'
            ? 'is-brightened'
            : ''

    return (
        <div
            className={`foury-auth-backdrop${ambientMode ? ` ${ambientMode}` : ''}`}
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

                <div key={mode} className="foury-auth-stage">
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
                                onFocus={() => {
                                    setFocusedField('text')
                                    setLookLength(email.length)
                                }}
                                onBlur={() => setFocusedField('idle')}
                                onChange={e => {
                                    setEmail(e.target.value)
                                    setLookLength(e.target.value.length)
                                }}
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
                    <form
                        className={`foury-auth-form${shaking ? ' has-error-shake' : ''}`}
                        onSubmit={handleSubmit}
                    >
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
                                onFocus={() => {
                                    setFocusedField('text')
                                    setLookLength(email.length)
                                }}
                                onBlur={() => setFocusedField('idle')}
                                onChange={e => {
                                    setEmail(e.target.value)
                                    setLookLength(e.target.value.length)
                                }}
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

                        <div className="foury-auth-field foury-auth-password">
                            <label htmlFor="foury-auth-password-input">Mật khẩu</label>
                            <div className="foury-auth-input-wrap foury-auth-password-bar">
                                <AuthCat state={catState} lookOffset={lookOffset} />
                                <input
                                    id="foury-auth-password-input"
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onFocus={() => setFocusedField('password')}
                                    onBlur={() => setFocusedField('idle')}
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
                                    onMouseDown={e => e.preventDefault()}
                                    onClick={() => setShowPassword(v => !v)}
                                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                                >
                                    <i className={showPassword
                                        ? 'fa-solid fa-eye-slash'
                                        : 'fa-solid fa-eye'} />
                                </button>
                            </div>
                        </div>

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
                            <div className="foury-auth-field foury-auth-password">
                                <label htmlFor="foury-auth-confirm-password-input">Xác nhận mật khẩu</label>
                                <div className="foury-auth-input-wrap">
                                    <input
                                        id="foury-auth-confirm-password-input"
                                        type={showConfirmPassword ? 'text' : 'password'}
                                        value={confirmPassword}
                                        onFocus={() => setFocusedField('confirm')}
                                        onBlur={() => setFocusedField('idle')}
                                        onChange={e => setConfirmPassword(e.target.value)}
                                        placeholder="Nhập lại mật khẩu"
                                        required
                                        autoComplete="new-password"
                                    />

                                    <button
                                        type="button"
                                        onMouseDown={e => e.preventDefault()}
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
                            </div>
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

                </div>

                {sealed && (
                    <div className="foury-auth-seal-overlay" role="status" aria-live="polite">
                        <div className="foury-auth-seal-stamp">
                            <span>FOURY</span>
                            <small>CHÀO MỪNG</small>
                        </div>
                        <p>Đăng nhập thành công</p>
                    </div>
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
