// Thành phần VariantSelector sẽ được tách từ giao diện hiện tại khi có nghiệp vụ tương ứng.

import { useEffect, useMemo, useState } from 'react'
import { sortSizes } from '../../utils/sortSizes.js'

export default function VariantSelector({
    variants = [],
    onChange,
    initialVariantId = null,
}) {
    const availableVariants = useMemo(
        () => Array.isArray(variants) ? variants : [],
        [variants]
    )

    const initialVariant = useMemo(() => {
        return (
            availableVariants.find(
                item => item.variant_id === initialVariantId
            ) ||
            availableVariants.find(
                item => Number(item.stock_quantity) > 0
            ) ||
            availableVariants[0] ||
            null
        )
    }, [availableVariants, initialVariantId])

    const [selectedColor, setSelectedColor] = useState(
        initialVariant?.color || ''
    )

    const [selectedVariant, setSelectedVariant] = useState(initialVariant)

    const colors = useMemo(
        () => [...new Set(
            availableVariants.map(item => item.color).filter(Boolean)
        )],
        [availableVariants]
    )

    const sizes = useMemo(
        () => sortSizes(
            new Set(
                availableVariants.map(item => item.size).filter(Boolean)
            )
        ),
        [availableVariants]
    )

    useEffect(() => {
        setSelectedColor(initialVariant?.color || '')
        setSelectedVariant(initialVariant)
    }, [initialVariant])

    function selectColor(color) {
        setSelectedColor(color)

        const colorVariants = availableVariants.filter(
            item => item.color === color
        )

        const nextVariant =
            colorVariants.find(item => Number(item.stock_quantity) > 0) ||
            colorVariants[0] ||
            null

        setSelectedVariant(nextVariant)
        onChange?.(nextVariant)
    }

    function selectSize(size) {
        const nextVariant = availableVariants.find(
            item =>
                item.color === selectedColor &&
                item.size === size &&
                Number(item.stock_quantity) > 0
        )

        if (!nextVariant) return

        setSelectedVariant(nextVariant)
        onChange?.(nextVariant)
    }

    function getVariantBySize(size) {
        return availableVariants.find(
            item =>
                item.color === selectedColor &&
                item.size === size
        )
    }

    if (availableVariants.length === 0) {
        return (
            <p className="variant-empty">
                Sản phẩm hiện chưa có biến thể.
            </p>
        )
    }

    return (
        <div className="variant-selector">
            <div className="variant-group">
                <div className="variant-heading">
                    <strong>Màu sắc:</strong>
                    <span>{selectedColor || 'Chưa chọn'}</span>
                </div>

                <div className="variant-options">
                    {colors.map(color => {
                        const colorVariants = availableVariants.filter(
                            item => item.color === color
                        )

                        const outOfStock = !colorVariants.some(
                            item => Number(item.stock_quantity) > 0
                        )

                        return (
                            <button
                                key={color}
                                type="button"
                                className={`variant-option ${
                                    selectedColor === color ? 'active' : ''
                                }`}
                                disabled={outOfStock}
                                onClick={() => selectColor(color)}
                                title={outOfStock ? 'Hết hàng' : color}
                            >
                                {color}
                            </button>
                        )
                    })}
                </div>
            </div>

            <div className="variant-group">
                <div className="variant-heading">
                    <strong>Kích thước:</strong>
                    <span>{selectedVariant?.size || 'Chưa chọn'}</span>
                </div>

                <div className="variant-options">
                    {sizes.map(size => {
                        const variant = getVariantBySize(size)
                        const outOfStock =
                            !variant ||
                            Number(variant.stock_quantity) <= 0

                        return (
                            <button
                                key={size}
                                type="button"
                                className={`variant-option ${
                                    selectedVariant?.size === size
                                        ? 'active'
                                        : ''
                                }`}
                                disabled={outOfStock}
                                onClick={() => selectSize(size)}
                                title={outOfStock ? 'Hết hàng' : size}
                            >
                                {size}
                            </button>
                        )
                    })}
                </div>
            </div>

            {selectedVariant && (
                <div className="variant-stock">
                    {Number(selectedVariant.stock_quantity) > 0 ? (
                        <span>
                            Còn {selectedVariant.stock_quantity} sản phẩm
                        </span>
                    ) : (
                        <span className="out-of-stock">
                            Hết hàng
                        </span>
                    )}
                </div>
            )}
        </div>
    )
}
