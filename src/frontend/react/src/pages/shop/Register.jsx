// Trang đăng ký tài khoản mới
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext.jsx'

export default function Register() {
    const { register } = useAuth()
    const navigate = useNavigate()

    const [form, setForm] = useState({
        full_name: '',
        email: '',
        phone: '',
        password: '',
        confirm_password: '',
    })
    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)

    async function handleSubmit(event) {
        event.preventDefault()
        setError('')

        if (form.password !== form.confirm_password) {
            setError('Mật khẩu xác nhận không khớp.')
            return
        }

        if (form.password.length < 8) {
            setError('Mật khẩu phải có ít nhất 8 ký tự.')
            return
        }

        setBusy(true)

        try {
            const { confirm_password, ...registerData } = form
            await register(registerData)

            navigate('/login', {
                state: {
                    successMessage: 'Đăng ký thành công. Vui lòng kiểm tra email để xác nhận tài khoản.',
                },
            })
        } catch (err) {
            setError(err.message || 'Đăng ký thất bại. Vui lòng thử lại.')
        } finally {
            setBusy(false)
        }
    }

    return (
        <main className="page-container auth-page">
            <div className="auth-card">
                <div className="store-title">
                    <p className="section-eyebrow">JOIN SOLEÁ</p>
                    <h1>Tạo tài khoản</h1>
                    <p>Đăng ký để trải nghiệm mua sắm cùng Soléa.</p>
                </div>

                <form onSubmit={handleSubmit}>
                    <label>
                        Họ và tên
                        <input
                            type="text"
                            value={form.full_name}
                            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                            placeholder="Nhập họ và tên"
                            autoComplete="name"
                            minLength={2}
                            required
                        />
                    </label>

                    <label>
                        Email
                        <input
                            type="email"
                            value={form.email}
                            onChange={(e) => setForm({ ...form, email: e.target.value })}
                            placeholder="Nhập email của bạn"
                            autoComplete="email"
                            required
                        />
                    </label>

                    <label>
                        Số điện thoại
                        <input
                            type="tel"
                            value={form.phone}
                            onChange={(e) => setForm({ ...form, phone: e.target.value })}
                            placeholder="Nhập số điện thoại của bạn"
                            autoComplete="tel"
                            pattern="(03|05|07|08|09)[0-9]{8}"
                            title="Vui lòng nhập số điện thoại Việt Nam gồm 10 chữ số."
                            required
                        />
                    </label>

                    <label>
                        Mật khẩu
                        <input
                            type="password"
                            value={form.password}
                            onChange={(e) => setForm({ ...form, password: e.target.value })}
                            placeholder="Tối thiểu 8 ký tự"
                            autoComplete="new-password"
                            minLength={8}
                            required
                        />
                    </label>

                    <label>
                        Xác nhận mật khẩu
                        <input
                            type="password"
                            value={form.confirm_password}
                            onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
                            placeholder="Nhập lại mật khẩu"
                            autoComplete="new-password"
                            minLength={8}
                            required
                        />
                    </label>

                    {error && <p className="form-error">{error}</p>}

                    <button className="primary-button" type="submit" disabled={busy}>
                        {busy ? 'Đang tạo tài khoản...' : 'Đăng ký'}
                    </button>
                </form>

                <p className="auth-switch">
                    Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
                </p>
            </div>
        </main>
    )
}
