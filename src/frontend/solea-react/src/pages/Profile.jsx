
import { useEffect, useState } from 'react'

const tabs = [
  { id: 'info', label: 'Thông tin cá nhân', icon: 'fa-user' },
  { id: 'measurements', label: 'Số đo cơ thể', icon: 'fa-ruler-combined' },
  { id: 'orders', label: 'Lịch sử mua hàng', icon: 'fa-box' },
  { id: 'favorites', label: 'Sản phẩm yêu thích', icon: 'fa-heart' },
  { id: 'addresses', label: 'Địa chỉ nhận hàng', icon: 'fa-location-dot' },
]

const emptyMeasurements = {
  height: '',
  weight: '',
  bust: '',
  waist: '',
  hip: '',
}

function Profile({
  user,
  onUpdateUser,
  onLogout,
  favorites = [],
  onToggleFavorite = () => {},
  onOpenProduct,
  onAddToCart,
  orders = [],
}) {
  const [activeTab, setActiveTab] = useState('info')
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    birthday: user?.birthday || '',
    gender: user?.gender || '',
    measurements: user?.measurements || emptyMeasurements,
  })

  const [addresses, setAddresses] = useState(user?.addresses || [])
  const [addressForm, setAddressForm] = useState({
    receiver: '',
    phone: '',
    detail: '',
  })
  const [editingAddress, setEditingAddress] = useState(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    setForm({
      name: user?.name || '',
      email: user?.email || '',
      phone: user?.phone || '',
      birthday: user?.birthday || '',
      gender: user?.gender || '',
      measurements: user?.measurements || emptyMeasurements,
    })
    setAddresses(user?.addresses || [])
  }, [user])

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    setMessage('')
  }

  const updateMeasurement = (field, value) => {
    setForm((prev) => ({
      ...prev,
      measurements: {
        ...prev.measurements,
        [field]: value,
      },
    }))
    setMessage('')
  }

  const handleSaveProfile = (e) => {
    e.preventDefault()

    if (!form.name.trim()) {
      setMessage('Vui lòng nhập họ và tên.')
      return
    }

    onUpdateUser({
      ...user,
      ...form,
      addresses,
    })

    setMessage('Thông tin của bạn đã được cập nhật!')
  }

  const resetAddressForm = () => {
    setAddressForm({
      receiver: '',
      phone: '',
      detail: '',
    })
    setEditingAddress(null)
  }

  const handleSaveAddress = (e) => {
    e.preventDefault()

    if (
      !addressForm.receiver.trim() ||
      !addressForm.phone.trim() ||
      !addressForm.detail.trim()
    ) {
      return
    }

    let updatedAddresses

    if (editingAddress !== null && editingAddress !== -1) {
      updatedAddresses = addresses.map((address, index) =>
        index === editingAddress
          ? { ...addressForm, isDefault: address.isDefault }
          : address
      )
    } else {
      updatedAddresses = [
        ...addresses,
        {
          ...addressForm,
          isDefault: addresses.length === 0,
        },
      ]
    }

    setAddresses(updatedAddresses)
    onUpdateUser({
      ...user,
      ...form,
      addresses: updatedAddresses,
    })
    resetAddressForm()
  }

  const handleEditAddress = (address, index) => {
    setAddressForm({
      receiver: address.receiver,
      phone: address.phone,
      detail: address.detail,
    })
    setEditingAddress(index)
  }

  const handleDeleteAddress = (index) => {
    const updated = addresses
      .filter((_, i) => i !== index)
      .map((address, i) => ({
        ...address,
        isDefault: addresses.some((item) => item.isDefault)
          ? address.isDefault
          : i === 0,
      }))

    setAddresses(updated)
    onUpdateUser({
      ...user,
      ...form,
      addresses: updated,
    })
  }

  const handleSetDefault = (index) => {
    const updated = addresses.map((address, i) => ({
      ...address,
      isDefault: i === index,
    }))

    setAddresses(updated)
    onUpdateUser({
      ...user,
      ...form,
      addresses: updated,
    })
  }

  const measurementFields = [
    { id: 'height', label: 'Chiều cao', unit: 'cm', placeholder: 'Ví dụ: 160' },
    { id: 'weight', label: 'Cân nặng', unit: 'kg', placeholder: 'Ví dụ: 50' },
    { id: 'bust', label: 'Vòng ngực', unit: 'cm', placeholder: 'Ví dụ: 84' },
    { id: 'waist', label: 'Vòng eo', unit: 'cm', placeholder: 'Ví dụ: 64' },
    { id: 'hip', label: 'Vòng hông', unit: 'cm', placeholder: 'Ví dụ: 90' },
  ]

  if (!user) {
    return (
      <main className="min-h-[60vh] flex flex-col items-center justify-center bg-[#fffaf8] px-6">
        <i className="fa-regular fa-user text-4xl text-[#d6b4b4] mb-4" />
        <h1 className="text-xl font-bold text-[#563b32]">
          Bạn chưa đăng nhập
        </h1>
        <p className="text-sm text-gray-400 mt-2">
          Vui lòng đăng nhập để xem hồ sơ cá nhân.
        </p>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#fffaf8] px-4 md:px-6 py-8 md:py-10">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1
            className="text-3xl font-bold text-[#563b32]"
            style={{ fontFamily: 'Georgia, serif' }}
          >
            Hồ sơ cá nhân
          </h1>
          <p className="text-sm text-gray-400 mt-2">
            Quản lý tài khoản và trải nghiệm mua sắm của bạn tại Soléa
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
          <aside className="bg-white border border-[#ead7d0] rounded-2xl p-4 h-fit">
            <div className="flex items-center gap-3 p-3 mb-4 border-b border-[#f0dfdc]">
              <div className="w-12 h-12 rounded-full bg-[#f7eeeb] flex items-center justify-center text-[#a96374] text-xl">
                <i className="fa-solid fa-user" />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-sm text-[#563b32] truncate">
                  {user.name}
                </p>
                <p className="text-xs text-gray-400 truncate">
                  {user.email}
                </p>
              </div>
            </div>

            <nav className="space-y-1">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id)
                    setMessage('')
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left text-xs font-semibold transition ${
                    activeTab === tab.id
                      ? 'bg-[#f7eeeb] text-[#a96374]'
                      : 'text-gray-500 hover:bg-[#fffaf8] hover:text-[#a96374]'
                  }`}
                >
                  <i className={`fa-solid ${tab.icon} w-4 text-center`} />
                  {tab.label}
                </button>
              ))}
            </nav>

            <button
              onClick={onLogout}
              className="w-full flex items-center gap-3 px-3 py-3 mt-4 border-t border-[#f0dfdc] text-xs font-semibold text-rose-500 hover:bg-rose-50 rounded-xl"
            >
              <i className="fa-solid fa-right-from-bracket w-4 text-center" />
              Đăng xuất
            </button>
          </aside>

          <section className="bg-white border border-[#ead7d0] rounded-2xl p-5 md:p-8 min-w-0">
            {activeTab === 'info' && (
              <form onSubmit={handleSaveProfile}>
                <div className="mb-7">
                  <h2 className="text-xl font-bold text-[#563b32]">
                    Thông tin cá nhân
                  </h2>
                  <p className="text-xs text-gray-400 mt-1">
                    Cập nhật thông tin tài khoản của bạn
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="profile-label">Họ và tên</label>
                    <input
                      value={form.name}
                      onChange={(e) => updateField('name', e.target.value)}
                      className="profile-input"
                      placeholder="Nhập họ và tên"
                    />
                  </div>

                  <div>
                    <label className="profile-label">Email</label>
                    <input
                      type="email"
                      value={form.email}
                      readOnly
                      className="profile-input bg-gray-50 text-gray-400"
                    />
                  </div>

                  <div>
                    <label className="profile-label">Số điện thoại</label>
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={(e) => updateField('phone', e.target.value)}
                      className="profile-input"
                      placeholder="Nhập số điện thoại"
                    />
                  </div>

                  <div>
                    <label className="profile-label">Ngày sinh</label>
                    <input
                      type="date"
                      value={form.birthday}
                      onChange={(e) => updateField('birthday', e.target.value)}
                      className="profile-input"
                    />
                  </div>

                  <div>
                    <label className="profile-label">Giới tính</label>
                    <select
                      value={form.gender}
                      onChange={(e) => updateField('gender', e.target.value)}
                      className="profile-input"
                    >
                      <option value="">Chọn giới tính</option>
                      <option value="female">Nữ</option>
                      <option value="male">Nam</option>
                      <option value="other">Khác</option>
                      <option value="private">Không muốn tiết lộ</option>
                    </select>
                  </div>
                </div>

                {message && (
                  <p className="text-xs text-[#a96374] mt-5">{message}</p>
                )}

                <button
                  type="submit"
                  className="mt-7 px-6 py-3 rounded-xl bg-[#bd7887] text-white text-xs font-bold hover:bg-[#a96374] transition"
                >
                  <i className="fa-solid fa-floppy-disk mr-2" />
                  Lưu thông tin
                </button>
              </form>
            )}

            {activeTab === 'measurements' && (
              <form onSubmit={handleSaveProfile}>
                <div className="mb-7">
                  <h2 className="text-xl font-bold text-[#563b32]">
                    Số đo cơ thể
                  </h2>
                  <p className="text-xs text-gray-400 mt-1">
                    Lưu số đo để Soléa hỗ trợ tư vấn kích cỡ trang phục phù hợp
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {measurementFields.map((field) => (
                    <div key={field.id}>
                      <label className="profile-label">{field.label}</label>
                      <div className="relative">
                        <input
                          type="number"
                          min="0"
                          step="0.1"
                          value={form.measurements?.[field.id] || ''}
                          onChange={(e) =>
                            updateMeasurement(field.id, e.target.value)
                          }
                          className="profile-input pr-14"
                          placeholder={field.placeholder}
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-gray-400">
                          {field.unit}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 p-4 rounded-xl bg-[#fffaf8] border border-[#ead7d0]">
                  <p className="text-xs text-[#a96374] font-semibold">
                    <i className="fa-solid fa-circle-info mr-2" />
                    Lưu ý
                  </p>
                  <p className="text-xs text-gray-500 mt-2 leading-6">
                    Các thông tin số đo là tùy chọn. Bạn có thể cập nhật
                    bất cứ lúc nào để hỗ trợ lựa chọn size quần áo.
                  </p>
                </div>

                {message && (
                  <p className="text-xs text-[#a96374] mt-5">{message}</p>
                )}

                <button
                  type="submit"
                  className="mt-7 px-6 py-3 rounded-xl bg-[#bd7887] text-white text-xs font-bold hover:bg-[#a96374] transition"
                >
                  <i className="fa-solid fa-floppy-disk mr-2" />
                  Lưu số đo
                </button>
              </form>
            )}

            
{activeTab === 'orders' && (
  <div>
    <h2 className="text-xl font-bold text-[#563b32]">
      Lịch sử mua hàng
    </h2>
    <p className="text-xs text-gray-400 mt-1">
      Theo dõi các đơn hàng của bạn tại Soléa
    </p>

    {!Array.isArray(orders) || orders.length === 0 ? (
      <div className="py-16 text-center">
        <i className="fa-solid fa-box-open text-4xl text-[#d6b4b4] mb-4" />
        <p className="text-sm font-semibold text-[#563b32]">
          Bạn chưa có đơn hàng nào
        </p>
        <p className="text-xs text-gray-400 mt-2">
          Các đơn hàng đã đặt sẽ xuất hiện tại đây.
        </p>
      </div>
    ) : (
      <div className="space-y-5 mt-6">
        {orders.map((order) => (
          <div
            key={order.id}
            className="border border-[#ead7d0] rounded-2xl p-4 md:p-5"
          >
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 pb-4 border-b border-[#f0dfdc]">
              <div>
                <p className="text-sm font-bold text-[#563b32]">
                  Đơn hàng #{order.id}
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  {new Date(order.createdAt).toLocaleString('vi-VN')}
                </p>
              </div>

              <span className="text-xs font-semibold bg-[#f7eeeb] text-[#a96374] px-3 py-2 rounded-full w-fit">
                {order.status || 'Đang xử lý'}
              </span>
            </div>

            <div className="space-y-3 py-4">
              {order.items.map((item, index) => (
                <div
                  key={`${order.id}-${item.id}-${index}`}
                  className="flex gap-3 items-center"
                >
                  <div className="w-16 h-16 shrink-0 bg-[#fffaf8] rounded-xl flex items-center justify-center">
                    <img
                      src={item.img}
                      alt={item.name}
                      className="w-full h-full object-contain"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#563b32]">
                      {item.name}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      Số lượng: {item.quantity}
                    </p>
                    <p className="text-sm font-bold text-[#b47783] mt-1">
                      {(item.price * item.quantity).toLocaleString('vi-VN')} đ
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-[#f0dfdc] pt-4 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">Người nhận</span>
                <span className="font-semibold text-[#563b32]">
                  {order.customer?.name}
                </span>
              </div>

              <div className="flex justify-between text-xs gap-4">
                <span className="text-gray-500 shrink-0">Số điện thoại</span>
                <span className="text-[#563b32]">
                  {order.customer?.phone}
                </span>
              </div>

              <div className="flex justify-between text-xs gap-4">
                <span className="text-gray-500 shrink-0">Địa chỉ</span>
                <span className="text-right text-[#563b32]">
                  {order.customer?.address}
                </span>
              </div>

              <div className="flex justify-between text-xs gap-4">
                <span className="text-gray-500">Thanh toán</span>
                <span className="text-[#563b32]">
                  {order.paymentMethod === 'COD'
                    ? 'Thanh toán khi nhận hàng'
                    : 'Chuyển khoản ngân hàng'}
                </span>
              </div>

              {order.customer?.note && (
                <div className="flex justify-between text-xs gap-4">
                  <span className="text-gray-500">Ghi chú</span>
                  <span className="text-right text-[#563b32]">
                    {order.customer.note}
                  </span>
                </div>
              )}

              <div className="flex justify-between items-center pt-3 border-t border-[#f0dfdc]">
                <span className="text-sm font-semibold text-[#563b32]">
                  Tổng thanh toán
                </span>
                <span className="text-lg font-bold text-[#a96374]">
                  {order.total.toLocaleString('vi-VN')} đ
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
)}

            {activeTab === 'favorites' && (
              <div>
                <h2 className="text-xl font-bold text-[#563b32]">
                  Sản phẩm yêu thích
                </h2>
                <p className="text-xs text-gray-400 mt-1">
                  Những sản phẩm bạn đã lưu để xem lại
                </p>

                {favorites.length === 0 ? (
                  <div className="py-16 text-center">
                    <i className="fa-regular fa-heart text-4xl text-[#d6b4b4] mb-4" />
                    <p className="text-sm font-semibold text-[#563b32]">
                      Danh sách yêu thích đang trống
                    </p>
                    <p className="text-xs text-gray-400 mt-2">
                      Hãy nhấn biểu tượng trái tim ở sản phẩm để lưu lại nhé!
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-6">
                    {favorites.map((product) => (
                      <div
                        key={product.id}
                        className="bg-white border border-[#ead7d0] rounded-2xl p-3 flex flex-col"
                      >
                        <div
                          onClick={() => onOpenProduct?.(product)}
                          className="h-36 bg-[#fffaf8] rounded-xl flex items-center justify-center overflow-hidden cursor-pointer"
                        >
                          <img
                            src={product.img}
                            alt={product.name}
                            className="w-full h-full object-contain"
                          />
                        </div>

                        <h3
                          onClick={() => onOpenProduct?.(product)}
                          className="text-sm font-bold text-[#563b32] mt-3 cursor-pointer hover:text-[#a96374]"
                        >
                          {product.name}
                        </h3>

                        <p className="text-sm font-bold text-[#b47783] mt-2">
                          {product.price.toLocaleString('vi-VN')} đ
                        </p>

                        <div className="flex gap-2 mt-3">
                          <button
                            onClick={() => onAddToCart?.(product)}
                            className="flex-1 bg-[#bd7887] text-white py-2 rounded-lg text-xs font-bold hover:bg-[#a96374]"
                          >
                            Thêm giỏ
                          </button>

                          <button
                            onClick={() => onToggleFavorite(product)}
                            className="w-9 rounded-lg border border-[#ead7d0] text-rose-500 hover:bg-rose-50"
                            title="Bỏ yêu thích"
                          >
                            <i className="fa-solid fa-heart" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'addresses' && (
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-7">
                  <div>
                    <h2 className="text-xl font-bold text-[#563b32]">
                      Địa chỉ nhận hàng
                    </h2>
                    <p className="text-xs text-gray-400 mt-1">
                      Quản lý địa chỉ giao hàng của bạn
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      resetAddressForm()
                      setEditingAddress(-1)
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#bd7887] text-white text-xs font-bold hover:bg-[#a96374]"
                  >
                    <i className="fa-solid fa-plus mr-2" />
                    Thêm địa chỉ
                  </button>
                </div>

                {editingAddress !== null && (
                  <form
                    onSubmit={handleSaveAddress}
                    className="bg-[#fffaf8] border border-[#ead7d0] rounded-2xl p-5 mb-6 space-y-4"
                  >
                    <h3 className="text-sm font-bold text-[#563b32]">
                      {editingAddress === -1
                        ? 'Địa chỉ mới'
                        : 'Chỉnh sửa địa chỉ'}
                    </h3>

                    <div>
                      <label className="profile-label">Tên người nhận</label>
                      <input
                        required
                        value={addressForm.receiver}
                        onChange={(e) =>
                          setAddressForm({
                            ...addressForm,
                            receiver: e.target.value,
                          })
                        }
                        className="profile-input"
                        placeholder="Tên người nhận"
                      />
                    </div>

                    <div>
                      <label className="profile-label">Số điện thoại</label>
                      <input
                        required
                        type="tel"
                        value={addressForm.phone}
                        onChange={(e) =>
                          setAddressForm({
                            ...addressForm,
                            phone: e.target.value,
                          })
                        }
                        className="profile-input"
                        placeholder="Số điện thoại nhận hàng"
                      />
                    </div>

                    <div>
                      <label className="profile-label">Địa chỉ chi tiết</label>
                      <textarea
                        required
                        value={addressForm.detail}
                        onChange={(e) =>
                          setAddressForm({
                            ...addressForm,
                            detail: e.target.value,
                          })
                        }
                        className="profile-input min-h-24 resize-y"
                        placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố"
                      />
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="px-5 py-2.5 rounded-xl bg-[#bd7887] text-white text-xs font-bold"
                      >
                        Lưu địa chỉ
                      </button>
                      <button
                        type="button"
                        onClick={resetAddressForm}
                        className="px-5 py-2.5 rounded-xl border border-[#ead7d0] text-gray-500 text-xs font-bold"
                      >
                        Hủy
                      </button>
                    </div>
                  </form>
                )}

                {addresses.length === 0 ? (
                  <div className="py-12 text-center">
                    <i className="fa-solid fa-location-dot text-4xl text-[#d6b4b4] mb-4" />
                    <p className="text-sm font-semibold text-[#563b32]">
                      Bạn chưa có địa chỉ nhận hàng
                    </p>
                    <p className="text-xs text-gray-400 mt-2">
                      Thêm địa chỉ để thuận tiện cho những lần mua sắm tiếp theo.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {addresses.map((address, index) => (
                      <div
                        key={index}
                        className="border border-[#ead7d0] rounded-xl p-4"
                      >
                        <div className="flex flex-col sm:flex-row justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-[#563b32]">
                                {address.receiver}
                              </span>
                              {address.isDefault && (
                                <span className="text-[10px] bg-[#f7eeeb] text-[#a96374] px-2 py-1 rounded-full">
                                  Mặc định
                                </span>
                              )}
                            </div>

                            <p className="text-xs text-gray-500 mt-2">
                              {address.phone}
                            </p>
                            <p className="text-xs text-gray-500 mt-1 leading-5">
                              {address.detail}
                            </p>
                          </div>

                          <div className="flex sm:flex-col items-start gap-3 text-xs shrink-0">
                            <button
                              onClick={() => handleEditAddress(address, index)}
                              className="text-[#a96374] hover:underline"
                            >
                              Sửa
                            </button>
                            <button
                              onClick={() => handleDeleteAddress(index)}
                              className="text-rose-500 hover:underline"
                            >
                              Xóa
                            </button>
                            {!address.isDefault && (
                              <button
                                onClick={() => handleSetDefault(index)}
                                className="text-gray-500 hover:underline"
                              >
                                Đặt mặc định
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  )
}

export default Profile
