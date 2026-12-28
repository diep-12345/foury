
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

export async function createBlog(data) {
    let thumbnail_url = data.thumbnail_url ?? null

    if (data.cover_image instanceof File) {
        const formData = new FormData()
        formData.append('file', data.cover_image)

        const uploaded = await upload(
            '/api/upload/image?folder=blogs',
            formData
        )

        thumbnail_url = uploaded?.image_url

        if (!thumbnail_url) {
            throw new Error('Không tải được ảnh bìa bài viết.')
        }
    }

    return post(BASE_URL, {
        title: data.title,
        content: data.content,
        thumbnail_url,
    })
}

export async function updateBlog(blogId, data) {
    const payload = {}

    if (data.title !== undefined) {
        payload.title = data.title
    }

    if (data.content !== undefined) {
        payload.content = data.content
    }

    if (data.cover_image instanceof File) {
        const formData = new FormData()
        formData.append('file', data.cover_image)

        const uploaded = await upload(
            '/api/upload/image?folder=blogs',
            formData
        )

        payload.thumbnail_url = uploaded?.image_url

        if (!payload.thumbnail_url) {
            throw new Error('Không tải được ảnh bìa bài viết.')
        }
    } else if (data.remove_cover_image) {
        payload.thumbnail_url = null
    } else if (data.thumbnail_url !== undefined) {
        payload.thumbnail_url = data.thumbnail_url
    }

    return patch(`${BASE_URL}/${blogId}`, payload)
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
