import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from 'react'

import {
    login as loginRequest,
    logout as logoutRequest,
    register as registerRequest,
} from '../services/authService.js'

import { getMyProfile } from '../services/profileService.js'

import {
    clearAuthToken,
    getAuthToken,
    setAuthToken,
} from '../services/apiClient.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null)
    const [loading, setLoading] = useState(true)

    const refreshProfile = useCallback(async () => {
        const profile = await getMyProfile()
        setUser(profile)
        return profile
    }, [])

    const signIn = useCallback(async (credentials) => {
        const result = await loginRequest(credentials)

        if (!result?.access_token) {
            throw new Error('Backend không trả về access token.')
        }

        setAuthToken(result.access_token)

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
        } catch {
            // Token hết hạn hoặc lỗi mạng: vẫn đăng xuất phía client
        } finally {
            clearAuthToken()
            setUser(null)
        }
    }, [])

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

        window.addEventListener('solea:unauthorized', handleUnauthorized)

        return () => {
            window.removeEventListener('solea:unauthorized', handleUnauthorized)
        }
    }, [])

    const value = useMemo(() => ({
        user,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin: String(user?.role || '').toLowerCase() === 'admin',
        login: signIn,
        logout: signOut,
        register: signUp,
        refreshProfile,
    }), [user, loading, signIn, signOut, signUp, refreshProfile])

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