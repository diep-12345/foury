import { useEffect, useRef } from 'react'
import '../../styles/animation/PetalClickEffect.css'

const CLICKABLE_SELECTOR = [
    'button',
    'a[href]',
    '[role="button"]',
    'input[type="button"]',
    'input[type="submit"]',
    'input[type="reset"]',
].join(',')

function random(min, max) {
    return Math.random() * (max - min) + min
}

function getEdgePoint(rect) {
    const side = Math.floor(Math.random() * 4)

    if (side === 0) {
        return { x: random(rect.left, rect.right), y: rect.top }
    }

    if (side === 1) {
        return { x: rect.right, y: random(rect.top, rect.bottom) }
    }

    if (side === 2) {
        return { x: random(rect.left, rect.right), y: rect.bottom }
    }

    return { x: rect.left, y: random(rect.top, rect.bottom) }
}

export default function PetalClickEffect() {
    const layerRef = useRef(null)

    useEffect(() => {
        const layer = layerRef.current
        if (!layer) return undefined

        const mediaQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)')

        function handleClick(event) {
            if (mediaQuery?.matches) return

            const target = event.target instanceof Element
                ? event.target.closest(CLICKABLE_SELECTOR)
                : null

            if (!target || target.matches(':disabled') || target.getAttribute('aria-disabled') === 'true') {
                return
            }

            if (!target.isConnected) return

            const rect = target.getBoundingClientRect()
            if (!rect.width || !rect.height) return

            const centerX = rect.left + rect.width / 2
            const centerY = rect.top + rect.height / 2

            for (let index = 0; index < 4; index += 1) {
                const point = getEdgePoint(rect)
                const directionX = point.x - centerX
                const directionY = point.y - centerY
                const length = Math.hypot(directionX, directionY) || 1
                const drift = random(13, 29)
                const swayX = random(-9, 9)
                const swayY = random(-8, 7)

                const petal = document.createElement('span')
                petal.className = 'foury-click-petal'
                petal.style.left = `${point.x}px`
                petal.style.top = `${point.y}px`
                petal.style.setProperty('--petal-x', `${(directionX / length) * drift + swayX}px`)
                petal.style.setProperty('--petal-y', `${(directionY / length) * drift + swayY}px`)
                petal.style.setProperty('--petal-rotate', `${random(-115, 115)}deg`)
                petal.style.setProperty('--petal-delay', `${random(0, 100)}ms`)
                petal.style.setProperty('--petal-scale', random(0.78, 1.08).toFixed(2))
                petal.style.setProperty('--petal-tone', Math.floor(random(1, 4)).toString())

                layer.appendChild(petal)
                petal.addEventListener('animationend', () => petal.remove(), { once: true })
            }
        }

        document.addEventListener('click', handleClick, true)

        return () => {
            document.removeEventListener('click', handleClick, true)
            layer.replaceChildren()
        }
    }, [])

    return <div ref={layerRef} className="foury-petal-layer" aria-hidden="true" />
}
