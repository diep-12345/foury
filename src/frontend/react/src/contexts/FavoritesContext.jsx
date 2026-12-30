// quản lý trạng thái danh sách yêu thích và các hành động liên quan đến danh sách yêu thích trên toàn bộ frontend Foury.
import { createContext, useContext, useEffect, useMemo, useState } from 'react'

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

    function addFavorite(product) {
        setItems((current) => current.some((item) => item.product_id === product.product_id)
            ? current
            : [...current, product])
    }

    function removeFavorite(productId) {
        setItems((current) => current.filter((item) => item.product_id !== productId))
    }

    function toggleFavorite(product) {
        setItems((current) => current.some((item) => item.product_id === product.product_id)
            ? current.filter((item) => item.product_id !== product.product_id)
            : [...current, product])
    }

    const value = useMemo(() => ({ items, addFavorite, removeFavorite, toggleFavorite, isFavorite: (id) => items.some((item) => item.product_id === id) }), [items])
    return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>
}

export function useFavorites() {
    const context = useContext(FavoritesContext)
    if (!context) throw new Error('useFavorites phải được sử dụng bên trong FavoritesProvider')
    return context
}
