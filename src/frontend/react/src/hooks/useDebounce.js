// Tránh việc gọi API quá nhiều lần khi người dùng nhập dữ liệu, ví dụ: tìm kiếm sản phẩm, lọc sản phẩm, ...
import { useEffect, useState } from 'react'

export default function useDebounce(value, delay = 300) {
    const [debounced, setDebounced] = useState(value)
    useEffect(() => {
        const timer = setTimeout(() => setDebounced(value), delay)
        return () => clearTimeout(timer)
    }, [value, delay])
    return debounced
}
