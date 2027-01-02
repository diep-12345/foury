
import { useEffect, useState } from 'react'

function getInitialPage() {
    return window.location.pathname.replace(/\/+$/, '') === '/reset-password'
        ? 'reset-password'
        : 'home'
}

function getResetToken() {
    return new URLSearchParams(window.location.search).get('token') || ''
}

export default function useShopNavigation() {
    const [page, setPage] = useState(getInitialPage)
    const [resetToken, setResetToken] = useState(getResetToken)
    const [productId, setProductId] = useState(null)
    const [reviewOrderItemId, setReviewOrderItemId] = useState(null)
    const [blogId, setBlogId] = useState(null)
    const [orderId, setOrderId] = useState(null)
    const [storeFilters, setStoreFilters] = useState({})

    useEffect(() => {
        function handlePopState() {
            setPage(getInitialPage())
            setResetToken(getResetToken())
        }

        window.addEventListener('popstate', handlePopState)

        return () => {
            window.removeEventListener('popstate', handlePopState)
        }
    }, [])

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

    function openProduct(id, orderItemId = null) {
        setProductId(id)
        setReviewOrderItemId(orderItemId)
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
        resetToken,
        productId,
        reviewOrderItemId,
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
