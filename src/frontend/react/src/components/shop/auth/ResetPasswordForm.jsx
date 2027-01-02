
import { useState } from 'react'
import { useAuth } from '../../../hooks/useAuth.js'
import '../../../styles/Auth.css'

export default function ResetPasswordForm({ token, onCompleted }) {
    const { resetPassword } = useAuth()

    const [password, setPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [showConfirmPassword, setShowConfirmPassword] = useState(false)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [loading, setLoading] = useState(false)

    async function handleSubmit(event) {
        event.preventDefault()
        setError('')
        setSuccess('')

        if (!token) {
            setError('Link đặt lại mật khẩu không hợp lệ.')
            return
        }

        const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/

        if (password.length < 8) {
            setError('Mật khẩu phải có ít nhất 8 ký tự.')
            return
        }

        if (!passwordRegex.test(password)) {
            setError('Mật khẩu cần có chữ hoa, chữ thường, số và ký tự đặc biệt.')
            return
        }

        if (password !== confirmPassword) {
            setError('Mật khẩu xác nhận không khớp.')
            return
        }

        setLoading(true)

        try {
            const result = await resetPassword({
                token,
                new_password: password,
            })

            setSuccess(
                result?.message ||
                'Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.'
            )

            setPassword('')
            setConfirmPassword('')
        } catch (err) {
            setError(
                err.message ||
                'Không thể đặt lại mật khẩu. Link có thể đã hết hạn.'
            )
        } finally {
            setLoading(false)
        }
    }

    return (
        <main className="foury-reset-page">
            <div className="foury-auth-modal foury-reset-modal">
                <div className="foury-auth-brand">
                    <span />
                    FOURY ACCOUNT
                    <span />
                </div>

                <div className="foury-auth-heading">
                    <p className="foury-auth-overline">
                        ACCOUNT RECOVERY
                    </p>

                    <h2>Đặt lại mật khẩu.</h2>

                    <p>
                        Hãy tạo mật khẩu mới để tiếp tục sử dụng tài khoản Foury.
                    </p>
                </div>

                {!token ? (
                    <div className="foury-auth-message error">
                        Link đặt lại mật khẩu không hợp lệ hoặc bị thiếu token.
                    </div>
                ) : success ? (
                    <>
                        <div className="foury-auth-message success">
                            {success}
                        </div>

                        <button
                            type="button"
                            className="foury-auth-submit"
                            onClick={onCompleted}
                        >
                            Về trang chủ
                        </button>
                    </>
                ) : (
                    <form
                        className="foury-auth-form"
                        onSubmit={handleSubmit}
                    >
                        <label className="foury-auth-field foury-auth-password">
                            <span>Mật khẩu mới</span>

                            <div className="foury-auth-input-wrap">
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={e => setPassword(e.target.value)}
                                    placeholder="Nhập mật khẩu mới"
                                    minLength={8}
                                    autoComplete="new-password"
                                    required
                                />

                                <button
                                    type="button"
                                    onClick={() => setShowPassword(v => !v)}
                                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                                >
                                    <i className={showPassword
                                        ? 'fa-solid fa-eye-slash'
                                        : 'fa-solid fa-eye'}
                                    />
                                </button>
                            </div>
                        </label>

                        <div className="foury-auth-password-rules">
                            <p>• Mật khẩu cần có ít nhất 8 ký tự.</p>
                            <p>• Bao gồm chữ hoa, chữ thường, số và ký tự đặc biệt.</p>
                        </div>

                        <label className="foury-auth-field foury-auth-password">
                            <span>Xác nhận mật khẩu</span>

                            <div className="foury-auth-input-wrap">
                                <input
                                    type={showConfirmPassword ? 'text' : 'password'}
                                    value={confirmPassword}
                                    onChange={e => setConfirmPassword(e.target.value)}
                                    placeholder="Nhập lại mật khẩu mới"
                                    autoComplete="new-password"
                                    required
                                />

                                <button
                                    type="button"
                                    onClick={() => setShowConfirmPassword(v => !v)}
                                    aria-label={showConfirmPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                                >
                                    <i className={showConfirmPassword
                                        ? 'fa-solid fa-eye-slash'
                                        : 'fa-solid fa-eye'}
                                    />
                                </button>
                            </div>
                        </label>

                        {error && (
                            <p className="foury-auth-message error">
                                {error}
                            </p>
                        )}

                        <button
                            type="submit"
                            className="foury-auth-submit"
                            disabled={loading}
                        >
                            {loading
                                ? 'Đang cập nhật...'
                                : 'Xác nhận mật khẩu mới'}
                        </button>
                    </form>
                )}

                <div className="foury-auth-decoration">
                    <span>✳</span>
                    <span>F</span>
                    <span>✳</span>
                </div>
            </div>
        </main>
    )
}
