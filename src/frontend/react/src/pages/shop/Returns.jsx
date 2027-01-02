import { useEffect, useState } from 'react'
import { getMyReturns, getReturnDetail } from '../../services/returnsService.js'
import { resolveMediaUrl } from '../../services/apiClient.js'
import Loading from '../../components/common/Loading.jsx'

const statusLabels = {
    pending: 'Chờ duyệt',
    approved: 'Đã duyệt',
    rejected: 'Từ chối',
}

const refundStatusLabels = {
    not_refunded: 'Chưa hoàn tiền',
    refunded: 'Đã hoàn tiền',
}

const dateFormat = (value) => {
    if (!value) return '—'
    return new Date(value).toLocaleString('vi-VN')
}

function renderStatus(status) {
    return <span className={`status-pill status-${status}`}>{statusLabels[status] || status || '—'}</span>
}

function renderRefundStatus(status) {
    return <span className={`status-pill status-${status}`}>{refundStatusLabels[status] || status || '—'}</span>
}

// Lịch sử yêu cầu trả hàng + xem chi tiết.
// Trước đây file này (614 dòng) còn ôm luôn cả form "tạo yêu cầu trả hàng"
// — phần đó nay nằm ở pages/shop/ReturnRequest.jsx, mở qua nút bên dưới.
export default function Returns({ onBack, onCreateNew }) {
    const [returns, setReturns] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const [selectedReturn, setSelectedReturn] = useState(null)
    const [detailLoading, setDetailLoading] = useState(false)

    useEffect(() => {
        let active = true

        async function loadReturns() {
            try {
                setLoading(true)
                setError('')

                const response = await getMyReturns()
                const returnData = Array.isArray(response) ? response : response?.items || response?.returns || []

                if (active) setReturns(returnData)
            } catch (err) {
                if (active) setError(err.message || 'Không thể tải dữ liệu đổi trả.')
            } finally {
                if (active) setLoading(false)
            }
        }

        loadReturns()

        return () => {
            active = false
        }
    }, [])

    async function openReturnDetail(returnId) {
        try {
            setDetailLoading(true)
            setError('')

            const response = await getReturnDetail(returnId)
            setSelectedReturn(response?.return_request || response?.data || response)
        } catch (err) {
            setError(err.message || 'Không thể tải chi tiết yêu cầu.')
        } finally {
            setDetailLoading(false)
        }
    }

    return (
        <main className="page-container order-page">
            <button className="back-link" onClick={onBack}>
                ← Quay lại tài khoản
            </button>

            <header className="store-title">
                <p className="section-eyebrow">AFTER-SALES</p>
                <h1>Đổi trả và hoàn tiền</h1>
                <p>Gửi yêu cầu trả hàng và theo dõi quá trình xử lý.</p>
            </header>

            {error && <p className="form-error">{error}</p>}

            <section className="order-card">
                <div className="order-card-top">
                    <h2>Lịch sử yêu cầu trả hàng</h2>
                    <button type="button" className="primary-button" onClick={onCreateNew}>
                        Tạo yêu cầu mới
                    </button>
                </div>

                {loading ? (
                    <Loading text="Đang tải..." />
                ) : returns.length === 0 ? (
                    <div className="empty-state">
                        <p>Bạn chưa có yêu cầu trả hàng nào.</p>
                    </div>
                ) : (
                    <div className="orders-list">
                        {returns.map((item) => (
                            <article className="order-card" key={item.return_id}>
                                <div className="order-card-top">
                                    <strong>Yêu cầu #{item.return_id}</strong>
                                    {renderStatus(item.status)}
                                </div>

                                <div className="order-card-meta">
                                    <span>Đơn hàng #{item.order_id}</span>
                                    <span>{dateFormat(item.created_at)}</span>
                                </div>

                                <p>Hoàn tiền: {refundStatusLabels[item.refund_status] || '—'}</p>

                                <button
                                    type="button"
                                    className="secondary-button"
                                    onClick={() => openReturnDetail(item.return_id)}
                                    disabled={detailLoading}
                                >
                                    {detailLoading ? 'Đang tải...' : 'Xem chi tiết'}
                                </button>
                            </article>
                        ))}
                    </div>
                )}
            </section>

            {selectedReturn && (
                <section className="order-card">
                    <h2>Chi tiết yêu cầu #{selectedReturn.return_id}</h2>

                    <p>Đơn hàng: #{selectedReturn.order_id}</p>
                    <p>Ngày tạo: {dateFormat(selectedReturn.created_at)}</p>
                    <p>Trạng thái yêu cầu: {renderStatus(selectedReturn.status)}</p>
                    <p>Trạng thái hoàn tiền: {renderRefundStatus(selectedReturn.refund_status)}</p>
                    <p>Lý do: {selectedReturn.reason || '—'}</p>
                    <p>Mô tả: {selectedReturn.description || '—'}</p>

                    {selectedReturn.evidence_image_url && (
                        <div>
                            <h3>Ảnh minh chứng</h3>
                            <img
                                src={resolveMediaUrl(selectedReturn.evidence_image_url)}
                                alt="Ảnh minh chứng trả hàng"
                                style={{ maxWidth: '240px', maxHeight: '240px', objectFit: 'contain', borderRadius: '8px' }}
                            />
                        </div>
                    )}

                    <button type="button" className="secondary-button" onClick={() => setSelectedReturn(null)}>
                        Đóng chi tiết
                    </button>
                </section>
            )}
        </main>
    )
}
