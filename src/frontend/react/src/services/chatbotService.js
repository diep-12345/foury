
import { get, post } from './apiClient.js'

// Tạo Header chứa token của phiên trò chuyện.
function chatHeaders(sessionToken) {
    return sessionToken ? { headers: { 'X-Chat-Session-Token': sessionToken } } : {}
}

// Tạo một phiên trò chuyện mới với chatbot.
export function createChatSession(title = 'Tư vấn thời trang') {
    return post('/chat/sessions', { title })
}

// Gửi tin nhắn của người dùng đến chatbot và nhận câu trả lời.
export function sendChatMessage(sessionId, message, sessionToken, context = {}) {
    if (!sessionId) {
        throw new Error('Không tìm thấy phiên trò chuyện.')
    }

    return post(
        `/chat/sessions/${sessionId}/messages`,
        { message, context },
        chatHeaders(sessionToken)
    )
}

// Lấy lịch sử tin nhắn của một phiên trò chuyện.
export function getChatHistory(sessionId, params = {}, sessionToken) {
    if (!sessionId) {
        throw new Error('Không tìm thấy phiên trò chuyện.')
    }

    return get(
        `/chat/sessions/${sessionId}/messages`,
        { page: params.page ?? 1, limit: params.limit ?? 50 },
        chatHeaders(sessionToken)
    )
}

// Gợi ý kích cỡ phù hợp với người dùng dựa trên thông tin cơ thể và sản phẩm.
export function getSizeRecommendation(data) {
    return post('/chat/size-recommendation', {
        product_id: Number(data.product_id),
        height: Number(data.height),
        weight: Number(data.weight),
        body_shape: data.body_shape || null,
        preferred_fit: data.preferred_fit || null,
    })
}
