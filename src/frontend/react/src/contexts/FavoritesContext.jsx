// quản lý trạng thái danh sách yêu thích và các hành động liên quan đến danh sách yêu thích trên toàn bộ frontend Foury.
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from 'react'
import {
    addFavorite as addFavoriteRequest,
    getFavorites,
    removeFavorite as removeFavoriteRequest,
} from '../services/favoriteService.js'
import { getAuthToken } from '../services/apiClient.js'

const FavoritesContext = createContext(null)
const STORAGE_KEY = 'foury-favorites'

function readFavorites() {
    try {
        const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
        return Array.isArray(value) ? value : []
    } catch {
        return []
    }
}

export function FavoritesProvider({ children }) {
    const [items, setItems] = useState(readFavorites)

    useEffect(() => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
    }, [items])

    useEffect(() => {
        let active = true

        async function syncFavorites() {
            if (!getAuthToken()) return

            try {
                const response = await getFavorites({
                    page: 1,
                    limit: 100,
                })
                if (active) {
                    setItems(
                        (response.items || [])
                            .map(item => item.product)
                            .filter(Boolean)
                    )
                }
            } catch (err) {
                console.warn('Không thể đồng bộ yêu thích:', err)
            }
        }

        syncFavorites()
        window.addEventListener('foury:auth-changed', syncFavorites)

        return () => {
            active = false
            window.removeEventListener('foury:auth-changed', syncFavorites)
        }
    }, [])

    const addFavorite = useCallback((product) => {
        setItems((current) => current.some((item) => item.product_id === product.product_id)
            ? current
            : [...current, product])

        if (getAuthToken()) {
            addFavoriteRequest(product.product_id)
                .then(() => {
                    window.dispatchEvent(
                        new CustomEvent('foury:interactions-changed')
                    )
                })
                .catch((err) => {
                    console.warn('Không thể lưu yêu thích:', err)
                    setItems((current) =>
                        current.filter(
                            item =>
                                item.product_id !== product.product_id
                        )
                    )
                })
        }
    }, [])

    const removeFavorite = useCallback((productId) => {
        const removed = items.find(
            item => item.product_id === productId
        )
        setItems((current) => current.filter((item) => item.product_id !== productId))

        if (getAuthToken()) {
            removeFavoriteRequest(productId)
                .then(() => {
                    window.dispatchEvent(
                        new CustomEvent('foury:interactions-changed')
                    )
                })
                .catch((err) => {
                    console.warn('Không thể bỏ yêu thích:', err)
                    if (removed) {
                        setItems((current) =>
                            current.some(
                                item => item.product_id === productId
                            )
                                ? current
                                : [...current, removed]
                        )
                    }
                })
        }
    }, [items])

    const toggleFavorite = useCallback((product) => {
        const exists = items.some(
            item => item.product_id === product.product_id
        )

        if (exists) {
            removeFavorite(product.product_id)
        } else {
            addFavorite(product)
        }
    }, [items, addFavorite, removeFavorite])

    const value = useMemo(
        () => ({
            items,
            addFavorite,
            removeFavorite,
            toggleFavorite,
            isFavorite: id =>
                items.some(item => item.product_id === id),
        }),
        [items, addFavorite, removeFavorite, toggleFavorite]
    )
    return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>
}

export function useFavorites() {
    const context = useContext(FavoritesContext)
    if (!context) throw new Error('useFavorites phải được sử dụng bên trong FavoritesProvider')
    return context
}
