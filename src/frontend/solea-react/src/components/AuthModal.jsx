
import { useState } from 'react'

function AuthModal({ onClose, onLogin }) {
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = (e) => {
    e.preventDefault()
    setError('')

    if (!email.trim() || !password.trim()) {
      setError('Vui lòng nhập đầy đủ email và mật khẩu.')
      return
    }

    if (mode === 'register') {
      if (!name.trim()) {
        setError('Vui lòng nhập họ và tên.')
        return
      }

      if (password.length < 6) {
        setError('Mật khẩu phải có ít nhất 6 ký tự.')
        return
      }

      if (password !== confirmPassword) {
        setError('Mật khẩu xác nhận không khớp.')
        return
      }
    }

    onLogin({
      name: mode === 'register' ? name : email.split('@')[0],
      email,
    })
  }

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-md rounded-3xl p-7 shadow-2xl relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-gray-400 hover:text-[#a96374] text-xl"
        >
          <i className="fa-solid fa-xmark" />
        </button>

        <div className="text-center mb-7">
          <h2
            className="text-3xl text-[#593b30]"
            style={{ fontFamily: 'Georgia, serif' }}
          >
            Soléa
          </h2>
          <p className="text-xs text-gray-400 mt-2">
            {mode === 'login'
              ? 'Chào mừng bạn quay trở lại!'
              : 'Tạo tài khoản để khám phá Soléa'}
          </p>
        </div>

        <div className="flex bg-[#f7eeeb] rounded-xl p-1 mb-6">
          <button
            type="button"
            onClick={() => {
              setMode('login')
              setError('')
            }}
            className={`flex-1 py-2 rounded-lg text-xs font-bold transition ${
              mode === 'login'
                ? 'bg-white text-[#a96374] shadow-sm'
                : 'text-gray-500'
            }`}
          >
            Đăng nhập
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('register')
              setError('')
            }}
            className={`flex-1 py-2 rounded-lg text-xs font-bold transition ${
              mode === 'register'
                ? 'bg-white text-[#a96374] shadow-sm'
                : 'text-gray-500'
            }`}
          >
            Đăng ký
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-[#563b32] mb-2">
                Họ và tên
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nhập họ và tên"
                className="w-full border border-[#ead7d0] rounded-xl px-4 py-3 text-sm outline-none focus:border-[#bd7887]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#563b32] mb-2">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="example@gmail.com"
              className="w-full border border-[#ead7d0] rounded-xl px-4 py-3 text-sm outline-none focus:border-[#bd7887]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#563b32] mb-2">
              Mật khẩu
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu"
                className="w-full border border-[#ead7d0] rounded-xl px-4 py-3 pr-12 text-sm outline-none focus:border-[#bd7887]"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400"
              >
                <i className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`} />
              </button>
            </div>
          </div>

          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-[#563b32] mb-2">
                Xác nhận mật khẩu
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu"
                className="w-full border border-[#ead7d0] rounded-xl px-4 py-3 text-sm outline-none focus:border-[#bd7887]"
              />
            </div>
          )}

          {error && (
            <p className="text-xs text-red-500">{error}</p>
          )}

          <button
            type="submit"
            className="w-full bg-[#bd7887] text-white py-3 rounded-xl text-sm font-bold hover:bg-[#a96374] transition"
          >
            {mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}
          </button>
        </form>

        <p className="text-center text-[11px] text-gray-400 mt-5">
          Bằng việc tiếp tục, bạn đồng ý với các điều khoản của Soléa.
        </p>
      </div>
    </div>
  )
}

export default AuthModal
