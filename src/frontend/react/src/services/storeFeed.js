// Bộ nhớ của trang cửa hàng. Nằm ngoài component nên vẫn còn khi mở chi tiết
// sản phẩm rồi quay lại. Trang nào đã xem thì giữ nguyên cho tới khi reset.
import { getProducts } from './productService.js'
import { getPersonalRecommendations } from './recommendationService.js'
import { recordInteractionIntent } from './interactionService.js'
import { getAuthToken } from './apiClient.js'

export const PAGE_SIZE = 12
const RECS_PER_PAGE = 4

const feeds = new Map()
let lastFilters = null
let recsRequest = null

export function resetStoreFeed() {
    feeds.clear()
    lastFilters = null
    recsRequest = null
}

window.addEventListener('foury:auth-changed', resetStoreFeed)

// Hành vi thay đổi: bỏ đề xuất cũ và các trang tải trước mà chưa ai xem.
// Trang đã xem vẫn giữ nguyên.
window.addEventListener('foury:interactions-changed', () => {
    recsRequest = null
    feeds.forEach(feed => {
        feed.pages.forEach((entry, page) => {
            if (entry.viewed) return
            entry.dropped = true
            entry.ids.forEach(id => feed.shownIds.delete(id))
            feed.pages.delete(page)
        })
    })
})

export const getLastFilters = () => lastFilters
export const rememberFilters = filters => { lastFilters = filters }

const idOf = product => product.product_id ?? product.id

// Chỉ trộn đề xuất ở chế độ xem mặc định. Khi tìm kiếm, lọc hoặc
// sắp xếp theo giá thì giữ đúng thứ tự người dùng yêu cầu.
const isMixed = filters =>
    !filters.keyword &&
    !filters.category_id &&
    !filters.min_price &&
    !filters.max_price &&
    filters.sort === 'newest'

// Dùng lại cho các trang sau cho tới khi hành vi thay đổi
function loadRecommendations() {
    if (!getAuthToken()) return Promise.resolve([])
    if (!recsRequest) {
        const request = getPersonalRecommendations({ page: 1, limit: 50 })
            .then(result =>
                (result?.items ?? []).map(item => item?.product).filter(Boolean)
            )
            .catch(err => {
                console.warn('Không thể tải sản phẩm đề xuất:', err)
                if (recsRequest === request) recsRequest = null
                return []
            })
        recsRequest = request
    }
    return recsRequest
}

// Xen đề xuất vào vị trí 1, 4, 7, 10
function interleave(picks, others) {
    const recs = [...picks]
    const rest = [...others]
    const items = []
    while (recs.length || rest.length) {
        if (recs.length && (items.length % 3 === 0 || !rest.length)) {
            items.push(recs.shift())
        } else {
            items.push(rest.shift())
        }
    }
    return items
}

async function buildMixedPage(feed, filters, entry) {
    const shown = [...feed.shownIds]

    // Hai request chạy song song
    const [result, recommendations] = await Promise.all([
        getProducts({ ...filters, page: 1, limit: PAGE_SIZE, exclude_ids: shown }),
        loadRecommendations(),
    ])

    const total = result.total + shown.length
    const size = Math.min(PAGE_SIZE, result.total)
    const picks = recommendations
        .filter(product => !feed.shownIds.has(idOf(product)))
        .slice(0, Math.min(RECS_PER_PAGE, size))
    const pickIds = new Set(picks.map(idOf))
    const others = result.items
        .filter(product => !pickIds.has(idOf(product)))
        .slice(0, size - picks.length)

    const items = interleave(picks, others)
    if (!entry.dropped) {
        entry.ids = items.map(idOf)
        entry.ids.forEach(id => feed.shownIds.add(id))
    }
    return { items, total }
}

async function buildPlainPage(filters) {
    const result = await getProducts({ ...filters, limit: PAGE_SIZE })
    const type = filters.keyword ? 'search' : filters.category_id ? 'category' : null

    if (type && getAuthToken() && result.items.length) {
        recordInteractionIntent(type, result.items.map(idOf))
            .then(() => window.dispatchEvent(new CustomEvent('foury:interactions-changed')))
            .catch(err => console.warn('Không thể ghi nhận ý định tìm kiếm:', err))
    }

    return { items: result.items, total: result.total }
}

function getEntry(filters) {
    const key = JSON.stringify([
    filters.keyword,
    filters.category_id,
    filters.sort,
    filters.min_price,
    filters.max_price,
])
    if (!feeds.has(key)) {
        feeds.set(key, { pages: new Map(), shownIds: new Set(), queue: Promise.resolve() })
    }
    const feed = feeds.get(key)

    if (!feed.pages.has(filters.page)) {
        const entry = { ids: [], viewed: false, dropped: false }
        // Dựng lần lượt từng trang để hai trang không lấy trùng sản phẩm
        entry.request = feed.queue.then(() =>
            isMixed(filters)
                ? buildMixedPage(feed, filters, entry)
                : buildPlainPage(filters)
        )
        feed.queue = entry.request.catch(() => {})
        entry.request.catch(() => feed.pages.delete(filters.page))
        feed.pages.set(filters.page, entry)
    }

    return feed.pages.get(filters.page)
}

export function getStorePage(filters) {
    const entry = getEntry(filters)
    entry.viewed = true
    return entry.request
}

// Tải trước trong nền. Chỉ áp dụng cho chế độ mặc định, vì tìm kiếm và
// lọc có ghi nhận hành vi.
export function prefetchStorePage(filters) {
    if (isMixed(filters)) getEntry(filters).request.catch(() => {})
}

export function prefetchFirstPage() {
    prefetchStorePage({
        keyword: '',
        category_id: '',
        sort: 'newest',
        page: 1,
        limit: PAGE_SIZE,
    })
}
