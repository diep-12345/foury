
// Hàm chuyển đổi sáng / tối
export function toggleTheme() {
    const html = document.documentElement
    const isDark = html.getAttribute('data-theme') === 'dark'

    if (isDark) {
        html.removeAttribute('data-theme')
        localStorage.setItem('theme', 'light')
    } else {
        html.setAttribute('data-theme', 'dark')
        localStorage.setItem('theme', 'dark')
    }
}

// Khôi phục giao diện đã lưu khi mới vào trang
export function initTheme() {
    const saved = localStorage.getItem('theme')
    if (saved === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark')
    }
}