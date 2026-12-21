
export default function ProductFilter({ filters, onChange, onReset }) {
    return (
        <section className="filter-row">
            <label>
                Giá từ
                <input
                    type="number"
                    min="0"
                    value={filters.min_price ?? ''}
                    onChange={(e) => onChange('min_price', e.target.value)}
                    placeholder="0"
                />
            </label>

            <label>
                Đến
                <input
                    type="number"
                    min="0"
                    value={filters.max_price ?? ''}
                    onChange={(e) => onChange('max_price', e.target.value)}
                    placeholder="Không giới hạn"
                />
            </label>
        </section>
    )
}
