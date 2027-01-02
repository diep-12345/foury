
import { get, post } from './apiClient.js'

export function createChatSession(title) {
    return post('/chat/sessions', { title })
}

export function sendChatMessage(sessionId, message, sessionToken) {
    return post(
        `/chat/sessions/${sessionId}/messages`,
        { message },
        {
            headers: sessionToken
                ? { 'X-Chat-Session-Token': sessionToken }
                : {},
        }
    )
}

export function getChatHistory(sessionId, params = {}, sessionToken) {
    return get(
        `/chat/sessions/${sessionId}/messages`,
        params,
        {
            headers: sessionToken
                ? { 'X-Chat-Session-Token': sessionToken }
                : {},
        }
    )
}

export function recommendSize(data) {
    return post('/chat/size-recommendation', data)
}

export const getSizeRecommendation = recommendSize
