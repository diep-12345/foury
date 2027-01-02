
import { useState } from 'react'
import '../../styles/Reviews.css'

const reviewFilters = [
    { value: 'reviewed', label: 'Đã đánh giá', count: 0 },
    { value: 'pending', label: 'Chưa đánh giá', count: 0 },
]

export default function Reviews() {
    const [filter, setFilter] = useState('reviewed')

    const isReviewed = filter === 'reviewed'

    return (
        <div className="my-reviews-panel">
            <header className="my-reviews-header">
                <div className="my-reviews-heading-icon">
                    <i className="fa-regular fa-star" />
                </div>

                <div>
                    <h2>Đánh giá của tôi</h2>
                    <p>
                        Xem và quản lý các đánh giá sản phẩm đã mua.
                    </p>
                </div>
            </header>

            <div
                className="my-reviews-filters"
                role="tablist"
                aria-label="Lọc trạng thái đánh giá"
            >
                {reviewFilters.map(item => (
                    <button
                        key={item.value}
                        type="button"
                        role="tab"
                        aria-selected={filter === item.value}
                        className={filter === item.value ? 'active' : ''}
                        onClick={() => setFilter(item.value)}
                    >
                        {item.label} ({item.count})
                    </button>
                ))}
            </div>

            <div className="my-reviews-empty">
                <div className="my-reviews-empty-icon">
                    <i
                        className={
                            isReviewed
                                ? 'fa-regular fa-star'
                                : 'fa-regular fa-clipboard'
                        }
                    />
                </div>

                <h3>
                    {isReviewed
                        ? 'Bạn chưa có đánh giá nào'
                        : 'Không có sản phẩm chờ đánh giá'}
                </h3>

                <p>
                    {isReviewed
                        ? 'Những đánh giá bạn gửi cho sản phẩm đã mua sẽ được lưu tại đây.'
                        : 'Các sản phẩm đã mua nhưng chưa được đánh giá sẽ xuất hiện tại đây.'}
                </p>
            </div>
        </div>
    )
}
