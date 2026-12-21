import { useState } from 'react'

// Quản lý "đang ở trang nào" của khu vực khách hàng (trang hiện tại, sản
// phẩm/bài viết/đơn hàng đang xem, bộ lọc cửa hàng).
// Trước đây toàn bộ phần này nằm lẫn trong routes/AppRoutes.jsx cùng với
// state của modal đăng nhập/giỏ hàng — nay tách riêng để AppRoutes chỉ còn
// lo việc hiển thị đúng trang theo state này.
export default function useShopNavigation() {
    const [page, setPage] = useState('home')
    const [productId, setProductId] = useState(null)
    const [blogId, setBlogId] = useState(null)
    const [orderId, setOrderId] = useState(null)
    const [storeFilters, setStoreFilters] = useState({})

    function scrollToTop() {
        window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    function navigate(target, filters = {}) {
        setPage(target)

        if (target === 'store') {
            setStoreFilters(filters)
        }

        scrollToTop()
    }

    function openProduct(id) {
        setProductId(id)
        setPage('detail')
        scrollToTop()
    }

    function openBlog(id) {
        setBlogId(id)
        setPage('blog-detail')
        scrollToTop()
    }

    function backToBlogs() {
        setPage('blog')
        scrollToTop()
    }

    function openOrder(id) {
        setOrderId(id)
        setPage('order-detail')
    }

    return {
        page,
        productId,
        blogId,
        orderId,
        storeFilters,
        navigate,
        openProduct,
        openBlog,
        backToBlogs,
        openOrder,
    }
}
