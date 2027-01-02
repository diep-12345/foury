const BASE_URL = 'https://provinces.open-api.vn/api/v2'

export async function getProvinces() {
    const response = await fetch(`${BASE_URL}/p/`)

    if (!response.ok) {
        throw new Error('Không thể tải danh sách tỉnh/thành phố.')
    }

    return response.json()
}

export async function getWards(provinceCode) {
    const response = await fetch(`${BASE_URL}/w/?province=${provinceCode}`)

    if (!response.ok) {
        throw new Error('Không thể tải danh sách phường/xã.')
    }

    return response.json()
}