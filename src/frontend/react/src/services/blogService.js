
import { get, post, patch, remove } from './apiClient.js'

export function getBlogs(params = {}) {
    return get('/blogs', params)
}

export function getBlogDetail(blogId) {
    return get(`/blogs/${blogId}`)
}

export function createBlog(data) {
    const formData = new FormData()

    formData.append('title', data.title)
    formData.append('content', data.content)

    if (data.cover_image) {
        formData.append('cover_image', data.cover_image)
    }

    return postForm('/blogs', formData)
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

    return patchForm(`/blogs/${blogId}`, formData)
}

export function deleteBlog(blogId) {
    return remove(`/blogs/${blogId}`)
}

export function likeBlog(blogId) {
    return putBlog(`/blogs/${blogId}/like`)
}

export function unlikeBlog(blogId) {
    return deleteBlogLike(`/blogs/${blogId}/like`)
}

export function getBlogComments(blogId, params = {}) {
    return get(`/blogs/${blogId}/comments`, params)
}

export function createBlogComment(blogId, data) {
    return post(`/blogs/${blogId}/comments`, data)
}

export function updateBlogComment(commentId, data) {
    return patch(`/blogs/comments/${commentId}`, data)
}

export function deleteBlogComment(commentId) {
    return remove(`/blogs/comments/${commentId}`)
}

import {
    upload,
    put,
} from './apiClient.js'

function postForm(url, body) {
    return upload(url, body)
}

function patchForm(url, body) {
    return upload(url, body, { method: 'PATCH' })
}

function putBlog(url) {
    return put(url)
}

function deleteBlogLike(url) {
    return remove(url)
}
