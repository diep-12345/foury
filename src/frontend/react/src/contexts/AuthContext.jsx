//quản lý trạng thái xác thực và thông tin đăng nhập của người dùng trên toàn bộ frontend Foury.
// Khai báo thư viện react
import {
    // tạo kho lưu trữ
    createContext,
    // gọi lại hàm, tránh việc tạo lại hàm khi component re-render
    useCallback,
    useContext,
    // thực hiện các tác dụng phụ, ví dụ: gọi API, đăng ký sự kiện, ...
    useEffect,
    //  ghi nhớ giá trị, lưu trữ trạng thái
    useMemo,
    useState,
} from 'react'
// lấy các hàm xác thực từ authService.js và profileService.js để sử dụng
import {
    login as loginRequest,
    logout as logoutRequest,
    // 	Hàm đăng ký
    register as registerRequest,
    verifyEmail as verifyEmailRequest,
    resendVerificationEmail as resendVerificationEmailRequest,
    forgotPassword as forgotPasswordRequest,
    resetPassword as resetPasswordRequest,
} from '../services/authService.js'

import { getMyProfile } from '../services/profileService.js'

import {// xóa, lấy, lưu trữ token xác thực từ localStorage
    clearAuthToken,
    getAuthToken,
    setAuthToken,
} from '../services/apiClient.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null)
    const [loading, setLoading] = useState(true)
    // Hàm refreshProfile được sử dụng để lấy thông tin hồ sơ người dùng hiện tại từ API và cập nhật trạng thái user trong context. Nó được sử dụng trong quá trình đăng nhập để đảm bảo rằng thông tin người dùng luôn được cập nhật sau khi đăng nhập thành công.
    const refreshProfile = useCallback(async () => {
        const profile = await getMyProfile()
        setUser(profile)
        return profile
    }, [])
// check backend xem user này đã đăng ký chưa, nếu đã đăng ký thì trả về access_token và thông tin user, nếu chưa đăng ký thì trả về lỗi. Nếu có access_token thì lưu vào localStorage để sử dụng cho các request tiếp theo. Nếu có thông tin user thì lưu vào state user, nếu không thì gọi refreshProfile để lấy thông tin user từ API.
    const signIn = useCallback(async (credentials) => {
        const result = await loginRequest(credentials)

        if (!result?.access_token) {
            throw new Error('Backend không trả về access token.')
        }

        setAuthToken(result.access_token)
        window.dispatchEvent(
            new CustomEvent('foury:auth-changed')
        )

        // Backend đã trả user trong response login thì dùng luôn, đỡ gọi thêm /api/users/me
        if (result.user) {
            setUser(result.user)
            return result.user
        }

        try {
            return await refreshProfile()
        } catch (error) {
            clearAuthToken()
            setUser(null)
            throw error
        }
    }, [refreshProfile])

    const signOut = useCallback(async () => {
    try {
        if (getAuthToken()) {
            await logoutRequest()
        }
    } catch (error) {
        console.error('Lỗi API đăng xuất:', error)
    } finally {
        clearAuthToken()
        setUser(null)
        window.dispatchEvent(
            new CustomEvent('foury:auth-changed')
        )

        alert('Đăng xuất thành công!')
    }
}, [])
// chưa có tài khoản thì gọi để đăng ký tài khoản
    const signUp = useCallback((data) => registerRequest(data), [])

    useEffect(() => {
        let active = true

        async function initialize() {
            try {
                if (getAuthToken()) {
                    const profile = await getMyProfile()

                    if (active) {
                        setUser(profile)
                    }
                }
            } catch {
                clearAuthToken()

                if (active) {
                    setUser(null)
                }
            } finally {
                if (active) {
                    setLoading(false)
                }
            }
        }

        initialize()

        return () => {
            active = false
        }
    }, [])

    // apiClient phát sự kiện này khi Backend trả 401 cho request có token
    useEffect(() => {
        function handleUnauthorized() {
            clearAuthToken()
            setUser(null)
        }

        window.addEventListener('foury:unauthorized', handleUnauthorized)

        return () => {
            window.removeEventListener('foury:unauthorized', handleUnauthorized)
        }
    }, [])
// gom các thông tin và hàm liên quan đến xác thực thành một object 
    const value = useMemo(() => ({
    user,
    loading,
    isAuthenticated: Boolean(user),
    isAdmin: String(user?.role || '').toLowerCase() === 'admin',
    login: signIn,
    logout: signOut,
    register: signUp,
    verifyEmail: verifyEmailRequest,
    resendVerificationEmail: resendVerificationEmailRequest,
    forgotPassword: forgotPasswordRequest,
    resetPassword: resetPasswordRequest,
    refreshProfile,
}), [user, loading, signIn, signOut, signUp, refreshProfile])
// chia sẻ dữa liệu cho các component con thông qua AuthContext.Provider, truyền vào value chứa thông tin và hàm xác thực
    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    )
}

export function useAuth() {
    const context = useContext(AuthContext)

    if (!context) {
        throw new Error('useAuth phải được sử dụng bên trong AuthProvider')
    }

    return context
}
