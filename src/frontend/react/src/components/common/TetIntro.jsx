import { useEffect, useState } from 'react'
import '../../styles/animation/TetIntro.css'

const TET_ICON_PATH = '/images/tetIcon'
const PETAL_COUNT = 32

function PetalSvg({ tone }) {
    const colors = [
        ['#fff0f3', '#f6b3c4'],
        ['#ffdce5', '#ed93ab'],
        ['#fff5f7', '#f4a8bc'],
    ][tone]
    const gradId = `petalGrad-${tone}`

    return (
        <svg viewBox="0 0 24 24" className="tet-petal-svg" aria-hidden="true">
            <defs>
                <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={colors[0]} />
                    <stop offset="100%" stopColor={colors[1]} />
                </linearGradient>
            </defs>
            <path
                fill={`url(#${gradId})`}
                d="M12 22 C8 19 3 13 4 7 C5 2 9 1 11 4 C11.5 4.8 12.5 4.8 13 4 C15 1 19 2 20 7 C21 13 16 19 12 22 Z"
            />
        </svg>
    )
}

function Lantern({ src, className = '' }) {
    return (
        <div className={`tet-lantern-wrap ${className}`} aria-hidden="true">
            <img className="tet-lantern-img" src={src} alt="" />
        </div>
    )
}

export default function TetIntro() {
    const [visible, setVisible] = useState(true)

    useEffect(() => {
        const timer = window.setTimeout(() => setVisible(false), 8000)
        return () => window.clearTimeout(timer)
    }, [])

    if (!visible) return null

    return (
        <div className="tet-intro" aria-hidden="true">
            {/* Dải lụa mờ bay nhẹ phía sau */}
            <div className="tet-silk-mist tet-silk-mist-1" />
            <div className="tet-silk-mist tet-silk-mist-2" />

            {/* Dải lụa màu nước chính trên đỉnh (đổi tên file nếu khác tet-ribbon.png) */}
            <div className="tet-ribbon">
                <img className="tet-ribbon-img" src={`${TET_ICON_PATH}/tet-ribbon.png`} alt="" />
            </div>

            {/* Cành đào trái + 2 đèn lồng */}
            <div className="tet-branch-wrap tet-branch-wrap-left">
                <img className="tet-branch-img" src={`${TET_ICON_PATH}/tet-branch.png`} alt="" />
                <Lantern src={`${TET_ICON_PATH}/tet-lantern-2.png`} className="tet-lantern-on-left-round" />
                <Lantern src={`${TET_ICON_PATH}/tet-lantern-1.png`} className="tet-lantern-on-left-slim" />
            </div>

            {/* Cành đào phải + đèn lồng tròn & khánh Tết */}
            <div className="tet-branch-wrap tet-branch-wrap-right">
                <img className="tet-branch-img tet-branch-img-flip" src={`${TET_ICON_PATH}/tet-branch.png`} alt="" />
                <Lantern src={`${TET_ICON_PATH}/tet-lantern-2.png`} className="tet-lantern-on-right-round" />
                <div className="tet-sign-wrap">
                    <img className="tet-sign-img" src={`${TET_ICON_PATH}/tet-sign.png`} alt="" />
                </div>
            </div>

            {/* Cánh hoa đào bay 1 phía từ trái sang phải ngay từ 0s */}
            <div className="tet-petals-layer">
                {Array.from({ length: PETAL_COUNT }, (_, index) => {
                    const isNear = index % 5 === 0
                    const tone = index % 3

                    return (
                        <div
                            key={index}
                            className={`tet-petal tet-petal-${index + 1} ${isNear ? 'tet-petal-near' : ''}`}
                        >
                            <PetalSvg tone={tone} />
                        </div>
                    )
                })}
            </div>
        </div>
    )
}