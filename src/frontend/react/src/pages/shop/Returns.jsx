
import { useEffect, useState } from 'react'
import {
    getMyOrders,
    getOrderDetail
} from '../../services/orderService.js'
import {
    uploadReturnImages,
    createReturnRequest,
    getMyReturns,
    getReturnDetail
} from '../../services/returnsService.js'
import { resolveMediaUrl } from '../../services/apiClient.js'

const statusLabels = {
    pending: 'Chờ duyệt',
    approved: 'Đã duyệt',
    rejected: 'Từ chối'
}

const refundStatusLabels = {
    not_refunded: 'Chưa hoàn tiền',
    refunded: 'Đã hoàn tiền'
}

const dateFormat = value => {
    if (!value) return '—'
    return new Date(value).toLocaleString('vi-VN')
}

export default function Returns({ onBack }) {
    const [orders, setOrders] = useState([])
    const [returns, setReturns] = useState([])

    const [selectedOrderId, setSelectedOrderId] = useState('')
    const [orderItems, setOrderItems] = useState([])
    const [selectedItems, setSelectedItems] = useState({})

    const [reason, setReason] = useState('')
    const [description, setDescription] = useState('')
    const [file, setFile] = useState(null)

    const [loading, setLoading] = useState(true)
    const [itemsLoading, setItemsLoading] = useState(false)
    const [submitting, setSubmitting] = useState(false)

    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')

    const [selectedReturn, setSelectedReturn] = useState(null)
    const [detailLoading, setDetailLoading] = useState(false)

    async function loadData() {
        try {
            setLoading(true)
            setError('')

            const [orderResponse, returnResponse] = await Promise.all([
                getMyOrders(),
                getMyReturns()
            ])

            const orderData = Array.isArray(orderResponse)
                ? orderResponse
                : orderResponse?.items || orderResponse?.orders || []

            const returnData = Array.isArray(returnResponse)
                ? returnResponse
                : returnResponse?.items || returnResponse?.returns || []

            setOrders(
                orderData.filter(order => order.status === 'delivered')
            )

            setReturns(returnData)
        } catch (err) {
            setError(err.message || 'Không thể tải dữ liệu đổi trả.')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        loadData()
    }, [])

    async function handleOrderChange(orderId) {
        setSelectedOrderId(orderId)
        setOrderItems([])
        setSelectedItems({})
        setError('')
        setSuccess('')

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
            setError(
                err.message || 'Không thể tải sản phẩm trong đơn hàng.'
            )
        } finally {
            setItemsLoading(false)
        }
    }

    function toggleItem(item) {
        const id = item.order_item_id

        setSelectedItems(prev => {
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

        const value = Math.min(
            maxQuantity,
            Math.max(1, Number(quantity) || 1)
        )

        setSelectedItems(prev => ({
            ...prev,
            [id]: value
        }))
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

        const items = Object.entries(selectedItems).map(
            ([order_item_id, quantity]) => ({
                order_item_id,
                quantity
            })
        )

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
            setSuccess('')

            let imageUrls = []

            if (file) {
                const imageResponse = await uploadReturnImages(
                    selectedOrderId,
                    [file]
                )

                imageUrls = imageResponse?.image_urls ||
                    imageResponse?.images?.map(image =>
                        typeof image === 'string' ? image : image.url
                    ) ||
                    []
            }

            await createReturnRequest(selectedOrderId, {
                items,
                reason,
                description: description.trim(),
                image_urls: imageUrls
            })

            setSelectedOrderId('')
            setOrderItems([])
            setSelectedItems({})
            setReason('')
            setDescription('')
            setFile(null)

            const fileInput = document.querySelector(
                '.return-file-input'
            )

            if (fileInput) fileInput.value = ''

            await loadData()

            setSuccess('Gửi yêu cầu trả hàng thành công.')
        } catch (err) {
            setError(
                err.message || 'Không thể gửi yêu cầu trả hàng.'
            )
        } finally {
            setSubmitting(false)
        }
    }

    async function openReturnDetail(returnId) {
        try {
            setDetailLoading(true)
            setError('')

            const response = await getReturnDetail(returnId)

            setSelectedReturn(
                response?.return_request || response?.data || response
            )
        } catch (err) {
            setError(
                err.message || 'Không thể tải chi tiết yêu cầu.'
            )
        } finally {
            setDetailLoading(false)
        }
    }

    function renderStatus(status) {
        return (
            <span className={`status-pill status-${status}`}>
                {statusLabels[status] || status || '—'}
            </span>
        )
    }

    function renderRefundStatus(status) {
        return (
            <span className={`status-pill status-${status}`}>
                {refundStatusLabels[status] || status || '—'}
            </span>
        )
    }

    return (
        <main className="page-container order-page">
            <button className="back-link" onClick={onBack}>
                ← Quay lại tài khoản
            </button>

            <header className="store-title">
                <p className="section-eyebrow">AFTER-SALES</p>
                <h1>Đổi trả và hoàn tiền</h1>
                <p>
                    Gửi yêu cầu trả hàng và theo dõi quá trình xử lý.
                </p>
            </header>

            {error && (
                <p className="form-error">{error}</p>
            )}

            {success && (
                <p className="success-message">{success}</p>
            )}

            <section className="checkout-form">
                <h2>Tạo yêu cầu trả hàng</h2>

                {loading ? (
                    <p>Đang tải dữ liệu...</p>
                ) : (
                    <form onSubmit={handleSubmit}>
                        <label>
                            Đơn hàng

                            <select
                                value={selectedOrderId}
                                onChange={e =>
                                    handleOrderChange(e.target.value)
                                }
                                required
                            >
                                <option value="">Chọn đơn hàng</option>

                                {orders.map(order => (
                                    <option
                                        key={order.order_id}
                                        value={order.order_id}
                                    >
                                        Đơn #{order.order_id} -{' '}
                                        {dateFormat(order.created_at)}
                                    </option>
                                ))}
                            </select>
                        </label>

                        {orders.length === 0 && (
                            <p>
                                Chưa có đơn hàng đã giao để yêu cầu trả hàng.
                            </p>
                        )}

                        {itemsLoading && (
                            <p>Đang tải danh sách sản phẩm...</p>
                        )}

                        {!itemsLoading && selectedOrderId && (
                            <div className="return-items">
                                <h3>Chọn sản phẩm muốn trả</h3>

                                {orderItems.length === 0 ? (
                                    <p>
                                        Đơn hàng không có sản phẩm.
                                    </p>
                                ) : (
                                    orderItems.map(item => (
                                        <article
                                            className="address-card"
                                            key={item.order_item_id}
                                        >
                                            <div>
                                                <label className="inline-check">
                                                    <input
                                                        type="checkbox"
                                                        checked={
                                                            selectedItems[item.order_item_id] !== undefined
                                                        }
                                                        onChange={() =>
                                                            toggleItem(item)
                                                        }
                                                    />

                                                    <strong>
                                                        {item.product_name ||
                                                            item.product?.name ||
                                                            item.name ||
                                                            'Sản phẩm'}
                                                    </strong>
                                                </label>

                                                <p>
                                                    Mã sản phẩm trong đơn:{' '}
                                                    {item.order_item_id}
                                                </p>

                                                <p>
                                                    Số lượng đã mua:{' '}
                                                    {item.quantity}
                                                </p>

                                                {selectedItems[item.order_item_id] !== undefined && (
                                                    <label>
                                                        Số lượng muốn trả

                                                        <input
                                                            type="number"
                                                            min="1"
                                                            max={item.quantity}
                                                            value={
                                                                selectedItems[item.order_item_id]
                                                            }
                                                            onChange={e =>
                                                                updateItemQuantity(
                                                                    item,
                                                                    e.target.value
                                                                )
                                                            }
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

                            <select
                                value={reason}
                                onChange={e => setReason(e.target.value)}
                                required
                            >
                                <option value="">Chọn lý do</option>
                                <option value="wrong_item">
                                    Sai sản phẩm
                                </option>
                                <option value="damaged">
                                    Sản phẩm bị lỗi
                                </option>
                                <option value="wrong_size">
                                    Sai kích thước
                                </option>
                                <option value="other">
                                    Lý do khác
                                </option>
                            </select>
                        </label>

                        <label>
                            Mô tả chi tiết

                            <textarea
                                rows={4}
                                value={description}
                                onChange={e =>
                                    setDescription(e.target.value)
                                }
                                placeholder="Mô tả tình trạng sản phẩm và lý do trả hàng..."
                                required
                            />
                        </label>

                        <label>
                            Ảnh minh chứng

                            <input
                                className="return-file-input"
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={handleFileChange}
                            />
                        </label>

                        {file && (
                            <p>
                                {file.name} -{' '}
                                {(file.size / 1024).toFixed(1)} KB
                            </p>
                        )}

                        <button
                            type="submit"
                            className="primary-button"
                            disabled={submitting || itemsLoading}
                        >
                            {submitting
                                ? 'Đang gửi yêu cầu...'
                                : 'Gửi yêu cầu trả hàng'}
                        </button>
                    </form>
                )}
            </section>

            <section className="order-card">
                <h2>Lịch sử yêu cầu trả hàng</h2>

                {loading ? (
                    <p>Đang tải...</p>
                ) : returns.length === 0 ? (
                    <div className="empty-state">
                        <p>Bạn chưa có yêu cầu trả hàng nào.</p>
                    </div>
                ) : (
                    <div className="orders-list">
                        {returns.map(item => (
                            <article
                                className="order-card"
                                key={item.return_id}
                            >
                                <div className="order-card-top">
                                    <strong>
                                        Yêu cầu #{item.return_id}
                                    </strong>

                                    {renderStatus(item.status)}
                                </div>

                                <div className="order-card-meta">
                                    <span>
                                        Đơn hàng #{item.order_id}
                                    </span>

                                    <span>
                                        {dateFormat(item.created_at)}
                                    </span>
                                </div>

                                <p>
                                    Hoàn tiền:{' '}
                                    {refundStatusLabels[item.refund_status] || '—'}
                                </p>

                                <button
                                    type="button"
                                    className="secondary-button"
                                    onClick={() =>
                                        openReturnDetail(item.return_id)
                                    }
                                    disabled={detailLoading}
                                >
                                    {detailLoading
                                        ? 'Đang tải...'
                                        : 'Xem chi tiết'}
                                </button>
                            </article>
                        ))}
                    </div>
                )}
            </section>

            {selectedReturn && (
                <section className="order-card">
                    <h2>
                        Chi tiết yêu cầu #{selectedReturn.return_id}
                    </h2>

                    <p>
                        Đơn hàng: #{selectedReturn.order_id}
                    </p>

                    <p>
                        Ngày tạo: {dateFormat(selectedReturn.created_at)}
                    </p>

                    <p>
                        Trạng thái yêu cầu:{' '}
                        {renderStatus(selectedReturn.status)}
                    </p>

                    <p>
                        Trạng thái hoàn tiền:{' '}
                        {renderRefundStatus(selectedReturn.refund_status)}
                    </p>

                    <p>
                        Lý do: {selectedReturn.reason || '—'}
                    </p>

                    <p>
                        Mô tả: {selectedReturn.description || '—'}
                    </p>

                    {selectedReturn.evidence_image_url && (
                        <div>
                            <h3>Ảnh minh chứng</h3>

                            <img
                                src={resolveMediaUrl(
                                    selectedReturn.evidence_image_url
                                )}
                                alt="Ảnh minh chứng trả hàng"
                                style={{
                                    maxWidth: '240px',
                                    maxHeight: '240px',
                                    objectFit: 'contain',
                                    borderRadius: '8px'
                                }}
                            />
                        </div>
                    )}

                    <button
                        type="button"
                        className="secondary-button"
                        onClick={() => setSelectedReturn(null)}
                    >
                        Đóng chi tiết
                    </button>
                </section>
            )}
        </main>
    )
}
