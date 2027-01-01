const LETTER_SIZE_ORDER = {
    xxxs: 0,
    '3xs': 0,
    xxs: 1,
    '2xs': 1,
    xs: 2,
    small: 3,
    s: 3,
    's/m': 4,
    's-m': 4,
    m: 5,
    'm+': 5.5,
    'm/l': 6,
    'm-l': 6,
    large: 7,
    l: 7,
    'l+': 7.5,
    'l-ll': 8,
    'l/xl': 8,
    'l-xl': 8,
    x: 9,
    xl: 9,
    'xl/2xl': 10,
    xx: 11,
    xxl: 11,
    '2xl': 11,
    xxxl: 12,
    '3xl': 12,
    xxxxl: 13,
    '4xl': 13,
    xxxxxl: 14,
    '5xl': 14,
    '6xl': 15,
}

const FREE_SIZE_RE = /^(free\s*size|freesize|free|one\s*size|f|fesize)/i
const LEADING_SIZE_NUM_RE = /^(?:size\s*)?(\d+)(?:\b|\s|$|[^0-9])/i
const EMBEDDED_LETTER_SIZE_RE =
    /(?:^|[\s:\-_/(\.,])(xxxs|3xs|xxs|2xs|xs|s\/m|s-m|m\/l|m-l|l\/xl|l-ll|l-xl|xxxxxl|5xl|6xl|xxxxl|4xl|xxxl|3xl|xxl|2xl|xl|small|large|s|m\+|m|l\+|l)(?:$|[\s:\-_/)\.,<])/i

function getSizeRank(size) {
    const low = String(size || '').trim().toLowerCase()

    if (FREE_SIZE_RE.test(low)) {
        return [3, 0, low]
    }

    const cleaned = low.replace(/^size\s+/, '').trim()
    if (cleaned in LETTER_SIZE_ORDER) {
        return [0, LETTER_SIZE_ORDER[cleaned], low]
    }

    const numMatch = low.match(LEADING_SIZE_NUM_RE)
    if (numMatch) {
        return [1, Number(numMatch[1]), low]
    }

    const letterMatch = low.match(EMBEDDED_LETTER_SIZE_RE)
    if (letterMatch) {
        const token = letterMatch[1].toLowerCase()
        if (token in LETTER_SIZE_ORDER) {
            return [0, LETTER_SIZE_ORDER[token], low]
        }
    }

    return [2, 0, low]
}

export function sortSizes(sizes) {
    return [...sizes].sort((a, b) => {
        const [ga, na, sa] = getSizeRank(a)
        const [gb, nb, sb] = getSizeRank(b)
        if (ga !== gb) return ga - gb
        if (na !== nb) return na - nb
        return sa.localeCompare(sb, 'vi')
    })
}
