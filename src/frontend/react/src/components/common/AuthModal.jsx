
import { useState } from 'react'
import { useAuth } from '../../contexts/AuthContext.jsx'

export default function AuthModal({ open, onClose }) {
    const { login } = useAuth()
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)

    if (!open) return null

    async function handleSubmit(e) {
        e.preventDefault()
        setError('')
        setLoading(true)

        try {
            await login({ email, password })
            setEmail('')
            setPassword('')
            onClose()
        } catch (err) {
            setError(err.message || 'Đăng nhập thất bại')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 1000,
                background: 'rgba(0,0,0,.45)',
                display: 'grid',
                placeItems: 'center',
                padding: 20
            }}
            onClick={onClose}
        >
            <div
                style={{
                    background: '#fffaf8',
                    width: '100%',
                    maxWidth: 420,
                    padding: 32,
                    borderRadius: 18,
                    color: '#563b32'
                }}
                onClick={e => e.stopPropagation()}
            >
                <button
                    type="button"
                    onClick={onClose}
                    style={{ float: 'right', border: 0, background: 'none' }}
                >
                    ✕
                </button>

                <h2>Đăng nhập Soléa</h2>
                <p>Chào mừng bạn quay trở lại!</p>

                <form onSubmit={handleSubmit}>
                    <label>Email</label>
                    <input
                        type="email"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        required
                        autoComplete="email"
                        style={{ width: '100%', padding: 12, margin: '8px 0 16px' }}
                    />

                    <label>Mật khẩu</label>
                    <input
                        type="password"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        required
                        autoComplete="current-password"
                        style={{ width: '100%', padding: 12, margin: '8px 0 16px' }}
                    />

                    {error && (
                        <p style={{ color: '#c0392b' }}>{error}</p>
                    )}

                    <button
                        type="submit"
                        className="primary-button"
                        disabled={loading}
                        style={{ width: '100%' }}
                    >
                        {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
                    </button>
                </form>
            </div>
        </div>
    )
}
