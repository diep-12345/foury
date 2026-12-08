
import { useState } from 'react'

function Cart({
    items,
    onClose,
    onChangeQuantity,
    onRemove,
    onCheckout = () => { },
}) {
    const [checkoutOpen, setCheckoutOpen] = useState(false)
    const [customer, setCustomer] = useState({
        name: '',
        phone: '',
        address: '',
        note: '',
        paymentMethod: 'COD',
    })

    const total = items.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
    )

    const formatPrice = (price) =>
        price.toLocaleString('vi-VN') + ' đ'

    const handleChange = (e) => {
        const { name, value } = e.target
        setCustomer((prev) => ({
            ...prev,
            [name]: value,
        }))
    }

    const handleSubmit = (e) => {
        e.preventDefault()

        const order = {
            id: `SOLEA${Date.now()}`,
            items: items.map((item) => ({ ...item })),
            total,
            customer: { ...customer },
            paymentMethod: customer.paymentMethod,
            status: 'Đang xử lý',
            createdAt: new Date().toISOString(),
        }

        onCheckout(order)
        setCheckoutOpen(false)
        onClose()
    }

    return (
        <div
            className="fixed inset-0 z-50 bg-black/40 flex justify-end"
            onClick={onClose}
        >
            <div
                className="bg-white w-full max-w-md h-full p-6 flex flex-col shadow-xl overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex justify-between items-center pb-5 border-b border-[#ead7d0]">
                    <div>
                        <h2
                            className="text-xl font-bold text-[#563b32]"
                            style={{ fontFamily: 'Georgia, serif' }}
                        >
                            {checkoutOpen ? 'Thông tin thanh toán' : 'Giỏ hàng của bạn'}
                        </h2>
                        <p className="text-xs text-gray-400 mt-1">
                            {checkoutOpen
                                ? 'Điền thông tin nhận hàng của bạn'
                                : `${items.reduce((sum, item) => sum + item.quantity, 0)} sản phẩm`}
                        </p>
                    </div>

                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-[#a96374] text-xl"
                    >
                        <i className="fa-solid fa-xmark" />
                    </button>
                </div>

                {!checkoutOpen ? (
                    <>
                        <div className="flex-1 overflow-y-auto">
                            {items.length === 0 ? (
                                <div className="text-center py-20">
                                    <i className="fa-solid fa-bag-shopping text-4xl text-[#d6b4b4] mb-4" />
                                    <p className="text-sm font-semibold text-[#563b32]">
                                        Giỏ hàng đang trống
                                    </p>
                                    <p className="text-xs text-gray-400 mt-2">
                                        Hãy khám phá và chọn những món đồ yêu thích nhé!
                                    </p>
                                    <button
                                        onClick={onClose}
                                        className="mt-5 px-5 py-2.5 rounded-xl bg-[#bd7887] text-white text-xs font-bold"
                                    >
                                        Tiếp tục mua sắm
                                    </button>
                                </div>
                            ) : (
                                <div className="divide-y divide-[#f0dfdc]">
                                    {items.map((item) => (
                                        <div key={item.id} className="flex gap-4 py-5">
                                            <div className="w-20 h-20 shrink-0 bg-[#fffaf8] rounded-xl flex items-center justify-center">
                                                <img
                                                    src={item.img}
                                                    alt={item.name}
                                                    className="w-full h-full object-contain"
                                                />
                                            </div>

                                            <div className="flex-1 min-w-0">
                                                <h3 className="text-sm font-bold text-[#563b32]">
                                                    {item.name}
                                                </h3>

                                                <p className="text-sm font-bold text-[#b47783] mt-1">
                                                    {formatPrice(item.price)}
                                                </p>

                                                <div className="flex justify-between items-center mt-3">
                                                    <div className="flex items-center border border-[#ead7d0] rounded-lg overflow-hidden">
                                                        <button
                                                            onClick={() => onChangeQuantity(item.id, -1)}
                                                            className="px-3 py-1 text-[#a96374] hover:bg-[#f7eeeb]"
                                                        >
                                                            −
                                                        </button>

                                                        <span className="px-2 text-xs">
                                                            {item.quantity}
                                                        </span>

                                                        <button
                                                            onClick={() => onChangeQuantity(item.id, 1)}
                                                            className="px-3 py-1 text-[#a96374] hover:bg-[#f7eeeb]"
                                                        >
                                                            +
                                                        </button>
                                                    </div>

                                                    <button
                                                        onClick={() => onRemove(item.id)}
                                                        className="text-xs text-gray-400 hover:text-red-500"
                                                    >
                                                        <i className="fa-regular fa-trash-can mr-1" />
                                                        Xóa
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {items.length > 0 && (
                            <div className="border-t border-[#ead7d0] pt-5">
                                <div className="flex justify-between items-center mb-5">
                                    <span className="text-sm text-gray-500">
                                        Tổng thanh toán
                                    </span>
                                    <span className="text-lg font-bold text-[#a96374]">
                                        {formatPrice(total)}
                                    </span>
                                </div>

                                <button
                                    onClick={() => setCheckoutOpen(true)}
                                    className="w-full py-3 rounded-xl bg-[#bd7887] text-white text-sm font-bold hover:bg-[#a96374] transition"
                                >
                                    Tiến hành thanh toán
                                </button>
                            </div>
                        )}
                    </>
                ) : (
                    <form onSubmit={handleSubmit} className="flex-1 flex flex-col">
                        <div className="flex-1 py-5 space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-[#563b32] mb-2">
                                    Họ và tên người nhận *
                                </label>
                                <input
                                    name="name"
                                    value={customer.name}
                                    onChange={handleChange}
                                    required
                                    placeholder="Nhập họ và tên"
                                    className="w-full border border-[#ead7d0] rounded-xl px-4 py-3 text-sm outline-none focus:border-[#bd7887]"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-[#563b32] mb-2">
                                    Số điện thoại *
                                </label>
                                <input
                                    name="phone"
                                    type="tel"
                                    value={customer.phone}
                                    onChange={handleChange}
                                    required
                                    pattern="[0-9]{10,11}"
                                    title="Số điện thoại phải gồm 10 hoặc 11 chữ số"
                                    placeholder="Nhập số điện thoại"
                                    className="w-full border border-[#ead7d0] rounded-xl px-4 py-3 text-sm outline-none focus:border-[#bd7887]"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-[#563b32] mb-2">
                                    Địa chỉ nhận hàng *
                                </label>
                                <textarea
                                    name="address"
                                    value={customer.address}
                                    onChange={handleChange}
                                    required
                                    rows={3}
                                    placeholder="Số nhà, đường, phường/xã, tỉnh/thành phố"
                                    className="w-full border border-[#ead7d0] rounded-xl px-4 py-3 text-sm outline-none focus:border-[#bd7887] resize-none"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-[#563b32] mb-2">
                                    Ghi chú đơn hàng
                                </label>
                                <textarea
                                    name="note"
                                    value={customer.note}
                                    onChange={handleChange}
                                    rows={2}
                                    placeholder="Ghi chú thêm nếu có..."
                                    className="w-full border border-[#ead7d0] rounded-xl px-4 py-3 text-sm outline-none focus:border-[#bd7887] resize-none"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-[#563b32] mb-2">
                                    Phương thức thanh toán
                                </label>

                                <div className="space-y-2">
                                    <label className="flex items-center gap-3 p-3 rounded-xl border border-[#ead7d0] cursor-pointer">
                                        <input
                                            type="radio"
                                            name="paymentMethod"
                                            value="COD"
                                            checked={customer.paymentMethod === 'COD'}
                                            onChange={handleChange}
                                            className="accent-[#bd7887]"
                                        />
                                        <span className="text-sm text-[#563b32]">
                                            Thanh toán khi nhận hàng (COD)
                                        </span>
                                    </label>

                                    <label className="flex items-center gap-3 p-3 rounded-xl border border-[#ead7d0] cursor-pointer">
                                        <input
                                            type="radio"
                                            name="paymentMethod"
                                            value="Bank Transfer"
                                            checked={customer.paymentMethod === 'Bank Transfer'}
                                            onChange={handleChange}
                                            className="accent-[#bd7887]"
                                        />
                                        <span className="text-sm text-[#563b32]">
                                            Chuyển khoản ngân hàng
                                        </span>
                                    </label>
                                </div>
                            </div>

                            <div className="bg-[#f7eeeb] rounded-xl p-4">
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-[#765e55]">
                                        Tổng thanh toán
                                    </span>
                                    <span className="text-lg font-bold text-[#a96374]">
                                        {formatPrice(total)}
                                    </span>
                                </div>
                            </div>

                            <p className="text-[11px] text-gray-400">
                                Đây là quy trình đặt hàng mô phỏng. Thanh toán trực tuyến chưa được kết nối.
                            </p>
                        </div>

                        <div className="border-t border-[#ead7d0] pt-4 space-y-3">
                            <button
                                type="submit"
                                className="w-full py-3 rounded-xl bg-[#bd7887] text-white text-sm font-bold hover:bg-[#a96374] transition"
                            >
                                Xác nhận đặt hàng
                            </button>

                            <button
                                type="button"
                                onClick={() => setCheckoutOpen(false)}
                                className="w-full py-2 text-sm text-[#a96374] hover:underline"
                            >
                                Quay lại giỏ hàng
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    )
}

export default Cart
