import { useEffect, useRef, useState } from 'react'
import { createChatSession, sendChatMessage, getChatHistory } from '../services/chatbotService.js'

const SESSION_KEY = 'foury-chat-session'
const SESSION_TOKEN_KEY = 'foury-chat-token'

const WELCOME_MESSAGE = {
    id: 'welcome',
    role: 'assistant',
    content: 'Xin chào! Mình là trợ lý thời trang Foury. Bạn cần tư vấn sản phẩm, màu sắc hay kích thước nào?',
}

function getMessageText(item) {
    return item.content || item.message || item.reply || item.text || ''
}

function normalizeMessage(item, index) {
    const role = item.role || item.sender || item.message_type || 'user'

    return {
        id: item.message_id || item.id || `message-${index}`,
        role: ['assistant', 'bot', 'ai'].includes(String(role).toLowerCase()) ? 'assistant' : 'user',
        content: getMessageText(item),
    }
}

function getErrorMessage(error) {
    if (error?.status === 401) return 'Phiên trò chuyện không hợp lệ. Vui lòng tạo cuộc trò chuyện mới.'
    if (error?.status === 403) return 'Bạn không có quyền truy cập phiên trò chuyện này.'
    if (error?.status === 404) return 'Không tìm thấy phiên trò chuyện. Vui lòng tạo cuộc trò chuyện mới.'
    if (error?.status === 429) return 'Bạn gửi tin nhắn quá nhanh. Vui lòng thử lại sau.'
    if (error?.status === 503) return 'Trợ lý AI hiện đang tạm thời không khả dụng. Tin nhắn của bạn chưa được trả lời. Vui lòng thử lại sau.'
    return error?.message || 'Không thể kết nối Chatbot. Vui lòng thử lại sau.'
}

// Toàn bộ state + gọi API của chatbot (phiên trò chuyện, gửi/nhận tin nhắn,
// xử lý lỗi). Trước đây phần này nằm lẫn với giao diện trong
// components/shop/ChatbotWidget.jsx (403 dòng); nay ChatbotWidget chỉ còn
// lo hiển thị, mọi logic chuyển vào hook này.
export default function useChatbot(isOpen) {
    const [sessionId, setSessionId] = useState(localStorage.getItem(SESSION_KEY) || '')
    const [sessionToken, setSessionToken] = useState(localStorage.getItem(SESSION_TOKEN_KEY) || '')
    const [messages, setMessages] = useState([WELCOME_MESSAGE])
    const [input, setInput] = useState('')
    const [loading, setLoading] = useState(false)
    const [initializing, setInitializing] = useState(false)
    const [error, setError] = useState('')

    const sessionRequestRef = useRef(null)

    function saveSessionToken(token) {
        if (token) {
            setSessionToken(token)
            localStorage.setItem(SESSION_TOKEN_KEY, token)
        } else {
            setSessionToken('')
            localStorage.removeItem(SESSION_TOKEN_KEY)
        }
    }

    async function loadHistory(id) {
        setInitializing(true)
        setError('')

        try {
            const response = await getChatHistory(id, { page: 1, limit: 50 }, sessionToken)
            const history = response?.items || response?.data?.items || response?.messages || response?.data?.messages || []

            if (Array.isArray(history) && history.length > 0) {
                setMessages(history.map(normalizeMessage))
            }
        } catch (err) {
            if (err?.status === 401 || err?.status === 403 || err?.status === 404) {
                localStorage.removeItem(SESSION_KEY)
                saveSessionToken('')
                setSessionId('')
                setMessages([WELCOME_MESSAGE])
                setError('Phiên trò chuyện đã hết hạn. Vui lòng mở cuộc trò chuyện mới.')
            } else {
                setError(getErrorMessage(err))
            }
        } finally {
            setInitializing(false)
        }
    }

    async function initializeChat() {
        if (sessionId) {
            await loadHistory(sessionId)
            return
        }

        if (sessionRequestRef.current) {
            return sessionRequestRef.current
        }

        setInitializing(true)
        setError('')

        const request = (async () => {
            try {
                const response = await createChatSession()
                const newSessionId = response?.session_id || response?.data?.session_id || response?.session?.session_id

                if (!newSessionId) {
                    throw new Error('Backend không trả về mã phiên trò chuyện.')
                }

                setSessionId(String(newSessionId))
                localStorage.setItem(SESSION_KEY, String(newSessionId))
                saveSessionToken(response?.session_token)
            } catch (err) {
                setError(getErrorMessage(err))
            } finally {
                setInitializing(false)
                sessionRequestRef.current = null
            }
        })()

        sessionRequestRef.current = request
        return request
    }

    useEffect(() => {
        if (isOpen) {
            initializeChat()
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen])

    async function sendMessage(event) {
        event?.preventDefault()

        const message = input.trim()
        if (!message || loading || initializing) return

        setError('')
        setInput('')

        const userMessage = { id: `user-${Date.now()}`, role: 'user', content: message }
        setMessages((previous) => [...previous, userMessage])
        setLoading(true)

        try {
            let currentSessionId = sessionId
            let currentToken = sessionToken

            if (!currentSessionId) {
                const response = await createChatSession()
                currentSessionId = response?.session_id || response?.data?.session_id || response?.session?.session_id

                if (!currentSessionId) {
                    throw new Error('Không thể tạo phiên trò chuyện.')
                }

                currentSessionId = String(currentSessionId)
                setSessionId(currentSessionId)
                localStorage.setItem(SESSION_KEY, currentSessionId)

                currentToken = response?.session_token || ''
                saveSessionToken(currentToken)
            }

            const response = await sendChatMessage(currentSessionId, message, currentToken)
            const reply = response?.reply || response?.data?.reply || response?.message?.reply || ''

            if (!reply) {
                throw new Error('Chatbot chưa trả về nội dung phản hồi.')
            }

            setMessages((previous) => [
                ...previous,
                {
                    id: response?.message_id || response?.data?.message_id || `assistant-${Date.now()}`,
                    role: 'assistant',
                    content: reply,
                },
            ])
        } catch (err) {
            setError(getErrorMessage(err))
        } finally {
            setLoading(false)
        }
    }

    function startNewConversation() {
        localStorage.removeItem(SESSION_KEY)
        saveSessionToken('')
        setSessionId('')
        setMessages([WELCOME_MESSAGE])
        setError('')
        sessionRequestRef.current = null
    }

    return {
        messages,
        input,
        setInput,
        loading,
        initializing,
        error,
        setError,
        sendMessage,
        startNewConversation,
    }
}
