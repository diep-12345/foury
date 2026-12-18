import { useState } from 'react'
import { useAuth } from '../../contexts/AuthContext.jsx'

export default function Register({ onBack }) {
    const { register } = useAuth()
    const [form, setForm] = useState({ full_name: '', email: '', phone: '', password: '' })
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [busy, setBusy] = useState(false)
    async function submit(event) {
        event.preventDefault(); setBusy(true); setError(''); setNotice('')
        try {
            await register(form)
            setNotice('Đăng ký thành công. Vui lòng kiểm tra email để xác nhận tài khoản.')
        } catch (err) { setError(err.message || 'Đăng ký thất bại.') }
        finally { setBusy(false) }
    }
    return <main className="page-container auth-page"><div className="auth-card"><div className="store-title"><p className="section-eyebrow">JOIN SOLEÁ</p><h1>Tạo tài khoản</h1><p>Đăng ký để trải nghiệm mua sắm cùng Soléa.</p></div><form onSubmit={submit}>
        <label>Họ và tên<input value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} minLength="2" required /></label>
        <label>Email<input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required /></label>
        <label>Số điện thoại<input type="tel" pattern="(03|05|07|08|09)[0-9]{8}" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} required /></label>
        <label>Mật khẩu<input type="password" minLength="8" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required /></label>
        {error && <p className="form-error">{error}</p>}{notice && <p className="form-success">{notice}</p>}
        <button className="primary-button" disabled={busy}>{busy ? 'Đang đăng ký...' : 'Đăng ký'}</button>
    </form>{onBack && <button className="text-link" onClick={onBack}>Quay lại</button>}</div></main>
}
