
export default function ProductFilter({ filters, onChange, onReset }) {
    return (
        <section className="filter-row">
            <label>
                Giá từ
                <input
                    type="number"
                    min="0"
                    value={filters.min_price}
                    onChange={(e) => onChange('min_price', e.target.value)}
                    placeholder="0"
                />
            </label>

            <label>
                Đến
                <input
                    type="number"
                    min="0"
                    value={filters.max_price}
                    onChange={(e) => onChange('max_price', e.target.value)}
                    placeholder="Không giới hạn"
                />
            </label>

            <label>
                Size
                <input
                    value={filters.size}
                    onChange={(e) => onChange('size', e.target.value)}
                    placeholder="S, M, L..."
                />
            </label>

            <label>
                Màu sắc
                <input
                    value={filters.color}
                    onChange={(e) => onChange('color', e.target.value)}
                    placeholder="Trắng, đen..."
                />
            </label>

            <button className="filter-reset" onClick={onReset}>
                Xóa bộ lọc
            </button>
        </section>
    )
}
