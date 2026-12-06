// Modal đăng nhập, đăng ký và xác nhận email
import { useState } from 'react'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { resendVerificationEmail } from '../../services/authService.js'

export default function AuthModal({ open, onClose, initialMode = 'login' }) {
  const { login, register } = useAuth()
  const [mode, setMode] = useState(initialMode)
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  if (!open) return null

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      if (mode === 'register') {
        await register(form)
        setMessage('Đăng ký thành công. Hãy kiểm tra email để xác nhận tài khoản.')
        setMode('verify')
      } else if (mode === 'login') {
        await login({ identifier: form.email.trim(), password: form.password })
        onClose()
      } else {
        await resendVerificationEmail(form.email)
        setMessage('Đã gửi lại email xác nhận nếu địa chỉ email hợp lệ.')
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="auth-modal">
        <button className="modal-close" onClick={onClose} aria-label="Đóng"><i className="fa-solid fa-xmark" /></button>
        <div className="auth-kicker">WELCOME TO SOLÉA</div>
        <h2>{mode === 'register' ? 'Tạo tài khoản' : mode === 'verify' ? 'Xác nhận email' : 'Chào mừng trở lại'}</h2>
        <p className="auth-subtitle">{mode === 'register' ? 'Bắt đầu hành trình tìm phong cách của riêng bạn.' : 'Đăng nhập để tiếp tục trải nghiệm mua sắm.'}</p>
        <div className="auth-tabs">
          <button className={mode === 'login' ? 'selected' : ''} onClick={() => { setMode('login'); setError(''); setMessage('') }}>Đăng nhập</button>
          <button className={mode === 'register' ? 'selected' : ''} onClick={() => { setMode('register'); setError(''); setMessage('') }}>Đăng ký</button>
        </div>
        <form onSubmit={submit} className="auth-form">
          {mode === 'register' && <label>Họ và tên<input value={form.full_name} onChange={(e) => update('full_name', e.target.value)} required minLength="2" placeholder="Nguyễn Văn A" /></label>}
          <label>{mode === 'login' ? 'Email hoặc số điện thoại' : 'Email'}<input type={mode === 'login' ? 'text' : 'email'} value={form.email} onChange={(e) => update('email', e.target.value)} required placeholder={mode === 'login' ? 'email@example.com hoặc 09xxxxxxxx' : 'email@example.com'} /></label>
          {mode === 'register' && <label>Số điện thoại<input type="tel" value={form.phone} onChange={(e) => update('phone', e.target.value)} required placeholder="09xxxxxxxx" /></label>}
          {mode !== 'verify' && <label>Mật khẩu<input type="password" value={form.password} onChange={(e) => update('password', e.target.value)} required minLength="8" placeholder="Tối thiểu 8 ký tự" /></label>}
          {error && <p className="form-error">{error}</p>}
          {message && <p className="form-success">{message}</p>}
          <button className="primary-button full-button" disabled={busy}>{busy ? 'Đang xử lý...' : mode === 'register' ? 'Tạo tài khoản' : mode === 'verify' ? 'Gửi lại email xác nhận' : 'Đăng nhập'}</button>
        </form>
        {mode === 'login' && <button className="text-button auth-resend" onClick={() => { setMode('verify'); setError(''); setMessage('') }}>Chưa nhận được email xác nhận?</button>}
        {mode === 'verify' && <button className="text-button auth-resend" onClick={() => setMode('login')}>Quay lại đăng nhập</button>}
      </section>
    </div>
  )
}