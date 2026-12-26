import { get } from './apiClient.js'

export function getPersonalRecommendations(params = {}) {
    return get(
        '/api/recommendations/personal',
        params,
        { cache: 'no-store' }
    )
}
