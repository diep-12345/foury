import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './routes/AppRoutes.jsx'
import { AuthProvider } from './contexts/AuthContext.jsx'
import { CartProvider } from './contexts/CartContext.jsx'
import { FavoritesProvider } from './contexts/FavoritesContext.jsx'
import './styles/index.css'

createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <AuthProvider>
            <CartProvider>
                <FavoritesProvider>
                    <App />
                </FavoritesProvider>
            </CartProvider>
        </AuthProvider>
    </React.StrictMode>
)
