import { useEffect, useState } from 'react'
import { getMyOrders, getOrderDetail } from '../../services/orderService.js'
import { uploadReturnImages, createReturnRequest } from '../../services/returnsService.js'

const dateFormat = (value) => {
    if (!value) return '—'
    return new Date(value).toLocaleString('vi-VN')
}

// Form tạo yêu cầu trả hàng. Trước đây phần này nằm lẫn trong Returns.jsx
// (614 dòng) cùng với danh sách yêu cầu đã gửi và phần xem chi tiết — còn
// bản thân file ReturnRequest.jsx (đúng ra là nơi chứa form này) chỉ là một
// trang trống 3 dòng, chưa từng được gắn vào điều hướng của app.
export default function ReturnRequest({ initialOrderId, onBack, onSubmitted }) {
    const [orders, setOrders] = useState([])
    const [loading, setLoading] = useState(true)

    const [selectedOrderId, setSelectedOrderId] = useState(initialOrderId ? String(initialOrderId) : '')
    const [orderItems, setOrderItems] = useState([])
    const [selectedItems, setSelectedItems] = useState({})
    const [itemsLoading, setItemsLoading] = useState(false)

    const [reason, setReason] = useState('')
    const [description, setDescription] = useState('')
    const [file, setFile] = useState(null)

    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => {
        let active = true

        async function loadOrders() {
            try {
                setLoading(true)
                setError('')

                const response = await getMyOrders()
                const orderData = Array.isArray(response) ? response : response?.items || response?.orders || []

                if (active) {
                    const deliveredOrders = orderData.filter((order) => order.status === 'delivered')
                    setOrders(deliveredOrders)
                    if (initialOrderId && deliveredOrders.some(order => String(order.order_id) === String(initialOrderId))) {
                        const detailResponse = await getOrderDetail(initialOrderId)
                        const detail = detailResponse?.order || detailResponse?.data?.order || detailResponse?.data || detailResponse
                        setOrderItems(Array.isArray(detail?.items) ? detail.items : Array.isArray(detail?.order_items) ? detail.order_items : [])
                    }
                }
            } catch (err) {
                if (active) setError(err.message || 'Không thể tải danh sách đơn hàng.')
            } finally {
                if (active) setLoading(false)
            }
        }

        loadOrders()

        return () => {
            active = false
        }
    }, [initialOrderId])

    async function handleOrderChange(orderId) {
        setSelectedOrderId(orderId)
        setOrderItems([])
        setSelectedItems({})
        setError('')

        if (!orderId) return

        try {
            setItemsLoading(true)

            const response = await getOrderDetail(orderId)
            const orderData = response?.order || response?.data || response
            const items = Array.isArray(orderData?.items)
                ? orderData.items
                : Array.isArray(orderData?.order_items)
                    ? orderData.order_items
                    : []

            setOrderItems(items)
        } catch (err) {
            setError(err.message || 'Không thể tải sản phẩm trong đơn hàng.')
        } finally {
            setItemsLoading(false)
        }
    }

    function toggleItem(item) {
        const id = item.order_item_id

        setSelectedItems((prev) => {
            const next = { ...prev }

            if (next[id] !== undefined) {
                delete next[id]
            } else {
                next[id] = 1
            }

            return next
        })
    }

    function updateItemQuantity(item, quantity) {
        const id = item.order_item_id
        const maxQuantity = Number(item.quantity) || 1
        const value = Math.min(maxQuantity, Math.max(1, Number(quantity) || 1))

        setSelectedItems((prev) => ({ ...prev, [id]: value }))
    }

    function handleFileChange(event) {
        const selectedFile = event.target.files?.[0]

        if (!selectedFile) {
            setFile(null)
            return
        }

        if (!selectedFile.type.startsWith('image/')) {
            setError('File phải là hình ảnh.')
            event.target.value = ''
            setFile(null)
            return
        }

        if (selectedFile.size > 5 * 1024 * 1024) {
            setError('Ảnh không được vượt quá 5MB.')
            event.target.value = ''
            setFile(null)
            return
        }

        setError('')
        setFile(selectedFile)
    }

    async function handleSubmit(event) {
        event.preventDefault()

        if (!selectedOrderId) {
            setError('Vui lòng chọn đơn hàng.')
            return
        }

        const items = Object.entries(selectedItems).map(([order_item_id, quantity]) => ({
            order_item_id,
            quantity,
        }))

        if (items.length === 0) {
            setError('Vui lòng chọn ít nhất một sản phẩm muốn trả.')
            return
        }

        if (!reason) {
            setError('Vui lòng chọn lý do trả hàng.')
            return
        }

        if (!description.trim()) {
            setError('Vui lòng mô tả tình trạng sản phẩm.')
            return
        }

        try {
            setSubmitting(true)
            setError('')

            let imageUrls = []

            if (file) {
                const imageResponse = await uploadReturnImages(selectedOrderId, [file])
                imageUrls = imageResponse?.image_urls ||
                    imageResponse?.images?.map((image) => (typeof image === 'string' ? image : image.url)) ||
                    []
            }

            await createReturnRequest(selectedOrderId, {
                items,
                reason,
                description: description.trim(),
                image_urls: imageUrls,
            })

            onSubmitted?.()
        } catch (err) {
            setError(err.message || 'Không thể gửi yêu cầu trả hàng.')
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <main className="page-container order-page">
            <button className="back-link" onClick={onBack}>
                ← Quay lại lịch sử đổi trả
            </button>

            <header className="store-title">
                <p className="section-eyebrow">AFTER-SALES</p>
                <h1>Tạo yêu cầu trả hàng</h1>
                <p>Chọn đơn hàng và sản phẩm bạn muốn trả.</p>
            </header>

            {error && <p className="form-error">{error}</p>}

            <section className="checkout-form">
                {loading ? (
                    <p>Đang tải dữ liệu...</p>
                ) : (
                    <form onSubmit={handleSubmit}>
                        <label>
                            Đơn hàng
                            <select
                                value={selectedOrderId}
                                onChange={(e) => handleOrderChange(e.target.value)}
                                required
                            >
                                <option value="">Chọn đơn hàng</option>

                                {orders.map((order) => (
                                    <option key={order.order_id} value={order.order_id}>
                                        Đơn #{order.order_id} - {dateFormat(order.created_at)}
                                    </option>
                                ))}
                            </select>
                        </label>

                        {orders.length === 0 && <p>Chưa có đơn hàng đã giao để yêu cầu trả hàng.</p>}

                        {itemsLoading && <p>Đang tải danh sách sản phẩm...</p>}

                        {!itemsLoading && selectedOrderId && (
                            <div className="return-items">
                                <h3>Chọn sản phẩm muốn trả</h3>

                                {orderItems.length === 0 ? (
                                    <p>Đơn hàng không có sản phẩm.</p>
                                ) : (
                                    orderItems.map((item) => (
                                        <article className="address-card" key={item.order_item_id}>
                                            <div>
                                                <label className="inline-check">
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedItems[item.order_item_id] !== undefined}
                                                        onChange={() => toggleItem(item)}
                                                    />

                                                    <strong>
                                                        {item.product_name || item.product?.name || item.name || 'Sản phẩm'}
                                                    </strong>
                                                </label>

                                                <p>Mã sản phẩm trong đơn: {item.order_item_id}</p>
                                                <p>Số lượng đã mua: {item.quantity}</p>

                                                {selectedItems[item.order_item_id] !== undefined && (
                                                    <label>
                                                        Số lượng muốn trả
                                                        <input
                                                            type="number"
                                                            min="1"
                                                            max={item.quantity}
                                                            value={selectedItems[item.order_item_id]}
                                                            onChange={(e) => updateItemQuantity(item, e.target.value)}
                                                        />
                                                    </label>
                                                )}
                                            </div>
                                        </article>
                                    ))
                                )}
                            </div>
                        )}

                        <label>
                            Lý do trả hàng
                            <select value={reason} onChange={(e) => setReason(e.target.value)} required>
                                <option value="">Chọn lý do</option>
                                <option value="wrong_item">Sai sản phẩm</option>
                                <option value="damaged">Sản phẩm bị lỗi</option>
                                <option value="wrong_size">Sai kích thước</option>
                                <option value="other">Lý do khác</option>
                            </select>
                        </label>

                        <label>
                            Mô tả chi tiết
                            <textarea
                                rows={4}
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Mô tả tình trạng sản phẩm và lý do trả hàng..."
                                required
                            />
                        </label>

                        <label>
                            Ảnh minh chứng
                            <input
                                className="return-file-input"
                                type="file"
                                accept="image/jpg,image/jpeg,image/png"
                                onChange={handleFileChange}
                            />
                        </label>

                        {file && (
                            <p>{file.name} - {(file.size / 1024).toFixed(1)} KB</p>
                        )}

                        <button type="submit" className="primary-button" disabled={submitting || itemsLoading}>
                            {submitting ? 'Đang gửi yêu cầu...' : 'Gửi yêu cầu trả hàng'}
                        </button>
                    </form>
                )}
            </section>
        </main>
    )
}
