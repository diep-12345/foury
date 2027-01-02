
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from 'react'
import { useAuth } from './AuthContext.jsx'
import { get, post, remove } from '../services/apiClient.js'
import LoginRequiredModal from '../components/common/LoginRequiredModal.jsx'
import { triggerHeartEffect } from '../utils/heartEffects.js'

const FavoritesContext = createContext(null)

function extractFavorites(response) {
    const data = response?.data ?? response

    const favorites = Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data?.favorites)
            ? data.favorites
            : Array.isArray(data)
                ? data
                : []

    return favorites
        .map(item => item?.product ?? item)
        .filter(product => product?.product_id != null)
}

export function FavoritesProvider({ children }) {
    const { isAuthenticated, user } = useAuth()

    const [items, setItems] = useState([])
    const [loading, setLoading] = useState(false)
    const [showLoginModal, setShowLoginModal] = useState(false)

    const userId = user?.user_id ?? user?.id ?? null

    const isFavorite = useCallback(
        productId => {
            if (!isAuthenticated || !userId || productId == null) {
                return false
            }

            return items.some(
                item => Number(item.product_id) === Number(productId)
            )
        },
        [items, isAuthenticated, userId]
    )

    const loadFavorites = useCallback(async () => {
        if (!isAuthenticated || !userId) {
            setItems([])
            return
        }

        setLoading(true)

        try {
            const response = await get('/api/products/favorites/me')
            setItems(extractFavorites(response))
        } catch (error) {
            console.error('Không thể tải danh sách yêu thích:', error)
            setItems([])
        } finally {
            setLoading(false)
        }
    }, [isAuthenticated, userId])

    useEffect(() => {
        let active = true

        async function load() {
            if (!isAuthenticated || !userId) {
                setItems([])
                setLoading(false)
                return
            }

            setItems([])
            setLoading(true)

            try {
                const response = await get('/api/products/favorites/me')

                if (active) {
                    setItems(extractFavorites(response))
                }
            } catch (error) {
                console.error('Không thể tải danh sách yêu thích:', error)

                if (active) {
                    setItems([])
                }
            } finally {
                if (active) {
                    setLoading(false)
                }
            }
        }

        load()

        return () => {
            active = false
        }
    }, [isAuthenticated, userId])

    const requireLogin = useCallback(() => {
        setShowLoginModal(true)
    }, [])

    const addFavorite = useCallback(async (product, element) => {
        if (!isAuthenticated || !userId) {
            requireLogin()
            return
        }

        const productId = product?.product_id

        if (productId == null || isFavorite(productId)) return

        await post(`/api/products/${productId}/favorite`, {})

        triggerHeartEffect(element, 'add')

        setItems(current => {
            if (
                current.some(
                    item => Number(item.product_id) === Number(productId)
                )
            ) {
                return current
            }

            return [...current, product]
        })
    }, [isAuthenticated, userId, isFavorite, requireLogin])

    const removeFavorite = useCallback(async (productId, element) => {
        if (!isAuthenticated || !userId) {
            requireLogin()
            return
        }

        if (productId == null) return

        await remove(`/api/products/${productId}/favorite`)

        triggerHeartEffect(element, 'remove')

        setItems(current =>
            current.filter(
                item => Number(item.product_id) !== Number(productId)
            )
        )
    }, [isAuthenticated, userId, requireLogin])

    const toggleFavorite = useCallback(async (product, element) => {
        if (!isAuthenticated || !userId) {
            requireLogin()
            return
        }

        const productId = product?.product_id

        if (productId == null) return

        if (isFavorite(productId)) {
            await removeFavorite(productId, element)
        } else {
            await addFavorite(product, element)
        }
    }, [
        isAuthenticated,
        userId,
        isFavorite,
        addFavorite,
        removeFavorite,
        requireLogin,
    ])

    const value = useMemo(() => ({
        items,
        loading,
        addFavorite,
        removeFavorite,
        toggleFavorite,
        isFavorite,
        loadFavorites,
    }), [
        items,
        loading,
        addFavorite,
        removeFavorite,
        toggleFavorite,
        isFavorite,
        loadFavorites,
    ])

    return (
        <FavoritesContext.Provider value={value}>
            {children}

            <LoginRequiredModal
                isOpen={showLoginModal}
                onClose={() => setShowLoginModal(false)}
                onLogin={() => {
                    setShowLoginModal(false)
                    window.dispatchEvent(new Event('foury:open-auth'))
                }}
                title="Đăng nhập để yêu thích"
                message="Vui lòng đăng nhập tài khoản Foury để lưu sản phẩm yêu thích."
            />
        </FavoritesContext.Provider>
    )
}

export function useFavorites() {
    const context = useContext(FavoritesContext)

    if (!context) {
        throw new Error(
            'useFavorites phải được sử dụng bên trong FavoritesProvider'
        )
    }

    return context
}
