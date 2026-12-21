import { get, post, put, patch, remove, upload } from './apiClient.js'

const BASE_URL = '/blogs'

// =========================
// BLOG
// =========================

export function getBlogs(params = {}) {
    return get(BASE_URL, params)
}

export function getBlogDetail(blogId) {
    return get(`${BASE_URL}/${blogId}`)
}

export function createBlog(data) {
    const formData = new FormData()

    formData.append('title', data.title)
    formData.append('content', data.content)

    if (data.cover_image) {
        formData.append('cover_image', data.cover_image)
    }

    return upload(BASE_URL, formData)
}

export function updateBlog(blogId, data) {
    const formData = new FormData()

    if (data.title !== undefined) {
        formData.append('title', data.title)
    }

    if (data.content !== undefined) {
        formData.append('content', data.content)
    }

    if (data.cover_image) {
        formData.append('cover_image', data.cover_image)
    }

    if (data.remove_cover_image) {
        formData.append('remove_cover_image', 'true')
    }

    return upload(`${BASE_URL}/${blogId}`, formData, { method: 'PATCH' })
}

export function deleteBlog(blogId) {
    return remove(`${BASE_URL}/${blogId}`)
}

// =========================
// BLOG LIKES
// =========================

export function likeBlog(blogId) {
    return put(`${BASE_URL}/${blogId}/like`)
}

export function unlikeBlog(blogId) {
    return remove(`${BASE_URL}/${blogId}/like`)
}

// =========================
// BLOG COMMENTS
// =========================

export function getBlogComments(blogId, params = {}) {
    return get(`${BASE_URL}/${blogId}/comments`, params)
}

export function createBlogComment(blogId, data) {
    return post(`${BASE_URL}/${blogId}/comments`, data)
}

export function updateBlogComment(commentId, data) {
    return patch(`${BASE_URL}/comments/${commentId}`, data)
}

export function deleteBlogComment(commentId) {
    return remove(`${BASE_URL}/comments/${commentId}`)
}

export function getBlogStats(blogId) {
    return get(`${BASE_URL}/${blogId}/stats`)
}