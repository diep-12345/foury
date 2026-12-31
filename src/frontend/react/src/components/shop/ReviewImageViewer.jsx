// tách ảnh trong review sp

import { useEffect } from 'react'
import '../../styles/ReviewImageViewer.css'

export default function ReviewImageViewer({ images, activeIndex, onClose, onChange }) {
    useEffect(() => {
        if (!images?.length) return

        const handleKeyDown = (event) => {
            if (event.key === 'Escape') onClose()
            if (event.key === 'ArrowLeft') {
                onChange((activeIndex - 1 + images.length) % images.length)
            }
            if (event.key === 'ArrowRight') {
                onChange((activeIndex + 1) % images.length)
            }
        }

        const previousOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        window.addEventListener('keydown', handleKeyDown)

        return () => {
            document.body.style.overflow = previousOverflow
            window.removeEventListener('keydown', handleKeyDown)
        }
    }, [images, activeIndex, onClose, onChange])

    if (!images?.length) return null

    return (
        <div
            className="review-image-viewer"
            onClick={onClose}
            role="presentation"
        >
            <button
                type="button"
                className="review-image-viewer-close"
                onClick={onClose}
                aria-label="Đóng ảnh"
            >
                ×
            </button>

            {images.length > 1 && (
                <button
                    type="button"
                    className="review-image-viewer-arrow prev"
                    onClick={(event) => {
                        event.stopPropagation()
                        onChange((activeIndex - 1 + images.length) % images.length)
                    }}
                    aria-label="Ảnh trước"
                >
                    ‹
                </button>
            )}

            <img
                className="review-image-viewer-main"
                src={images[activeIndex]}
                alt={`Ảnh đánh giá ${activeIndex + 1}`}
                onClick={(event) => event.stopPropagation()}
            />

            {images.length > 1 && (
                <button
                    type="button"
                    className="review-image-viewer-arrow next"
                    onClick={(event) => {
                        event.stopPropagation()
                        onChange((activeIndex + 1) % images.length)
                    }}
                    aria-label="Ảnh tiếp theo"
                >
                    ›
                </button>
            )}

            {images.length > 1 && (
                <span className="review-image-viewer-counter">
                    {activeIndex + 1} / {images.length}
                </span>
            )}
        </div>
    )
}
