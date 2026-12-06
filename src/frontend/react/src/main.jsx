// Khởi tạo ứng dụng React và các Context dùng chung
import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './routes/AppRoutes.jsx'
import { AuthProvider } from './contexts/AuthContext.jsx'
import { CartProvider } from './contexts/CartContext.jsx'
import './styles/global.css'
import './styles/shop.css'

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <CartProvider>
        <App />
      </CartProvider>
    </AuthProvider>
  </React.StrictMode>,
)