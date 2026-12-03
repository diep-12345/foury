
function Header({ onNavigate, onOpenCart, onOpenLogin, user, cartCount = 0 }) {
  return (
    <header className="bg-white/80 backdrop-blur-md border-b border-pastel-100 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center gap-4">

        <button
          onClick={() => onNavigate('home')}
          className="cursor-pointer flex items-center space-x-2"
        >
          <img
            src="/images/ảnh_logo.png"
            alt="Soléa logo"
            className="w-9 h-9 rounded-full object-cover"
          />

          <span
            className="text-3xl tracking-tight text-[#593b30]"
            style={{ fontFamily: 'Georgia, serif' }}
          >
            Soléa
          </span>
        </button>

        <nav className="flex flex-1 justify-start ml-8 space-x-5 text-xs font-bold text-gray-600">
          <button
            onClick={() => onNavigate('home')}
            className="hover:text-pastel-400"
          >
            Trang Chủ
          </button>

          <button
            onClick={() => onNavigate('store')}
            className="hover:text-pastel-400"
          >
            Cửa Hàng
          </button>

          <button
            onClick={() => onNavigate('blog')}
            className="hover:text-pastel-400"
          >
            Blog
          </button>
        </nav>

        <div className="flex items-center space-x-4">
          <button
            onClick={onOpenCart}
            className="relative p-2 text-gray-700 hover:text-pastel-400 transition"
            aria-label="Mở giỏ hàng"
          >
            <i className="fa-solid fa-bag-shopping text-xl"></i>

           {cartCount > 0 && (
  <span className="absolute -top-1 -right-1 bg-pastel-400 text-white text-[10px] w-5 h-5 rounded-full flex items-center justify-center font-bold">
    {cartCount}
  </span>
)}
          </button>

          {user ? (
            <button
              onClick={() => onNavigate('profile')}
              className="flex items-center space-x-2 bg-pastel-50 border border-pastel-200 text-gray-800 px-3.5 py-1.5 rounded-full text-xs font-bold"
            >
              <img
                src="https://ui-avatars.com/api/?name=Solea+User&background=f4a2b1&color=fff"
                alt="Avatar"
                className="w-5 h-5 rounded-full"
              />
              <span>{user.name || 'Tài khoản'}</span>
            </button>
          ) : (
            <button
              onClick={onOpenLogin}
              className="flex items-center space-x-1.5 bg-pastel-300 text-white px-4 py-2 rounded-full text-xs font-bold hover:bg-pastel-400 transition shadow-sm"
            >
              <i className="fa-regular fa-user"></i>
              <span>Đăng nhập</span>
            </button>
          )}
        </div>

      </div>
    </header>
  )
}

export default Header
