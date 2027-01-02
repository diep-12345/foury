import { useEffect, useRef, useState } from 'react'

const PALETTE = ['#b47d89', '#c9919d', '#e7b7c0', '#f5dce0', '#fff8f7', '#d8a7a0']
const HEARTS = ['💗', '💖', '💕', '💞', '💓', '❤️', '💘']

class HeartSoundEngine {
    constructor() {
        this.context = null
        this.enabled = true
        this.oscillator = null
        this.gain = null
    }

    getContext() {
        if (!this.enabled) return null
        if (!this.context) {
            const AudioContext = window.AudioContext || window.webkitAudioContext
            if (!AudioContext) return null
            this.context = new AudioContext()
        }
        if (this.context.state === 'suspended') this.context.resume().catch(() => {})
        return this.context
    }

    playPop(combo = 1) {
        const context = this.getContext()
        if (!context) return
        const now = context.currentTime
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        const frequency = 290 + Math.min(combo, 20) * 18
        oscillator.type = 'sine'
        oscillator.frequency.setValueAtTime(frequency, now)
        oscillator.frequency.exponentialRampToValueAtTime(frequency * 2.1, now + 0.08)
        oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.4, now + 0.14)
        gain.gain.setValueAtTime(0.001, now)
        gain.gain.linearRampToValueAtTime(0.12, now + 0.015)
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16)
        oscillator.connect(gain)
        gain.connect(context.destination)
        oscillator.start(now)
        oscillator.stop(now + 0.17)
    }

    startCharge() {
        const context = this.getContext()
        if (!context || this.oscillator) return
        const now = context.currentTime
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.type = 'triangle'
        oscillator.frequency.setValueAtTime(160, now)
        gain.gain.setValueAtTime(0.001, now)
        gain.gain.linearRampToValueAtTime(0.055, now + 0.08)
        oscillator.connect(gain)
        gain.connect(context.destination)
        oscillator.start(now)
        this.oscillator = oscillator
        this.gain = gain
    }

    updateCharge(progress) {
        if (!this.oscillator || !this.gain || !this.context) return
        const now = this.context.currentTime
        this.oscillator.frequency.setTargetAtTime(160 + progress * 640, now, 0.04)
        this.gain.gain.setTargetAtTime(0.045 + progress * 0.075, now, 0.04)
    }

    stopCharge() {
        if (!this.oscillator || !this.gain || !this.context) return
        try {
            const now = this.context.currentTime
            this.gain.gain.cancelScheduledValues(now)
            this.gain.gain.setTargetAtTime(0.0001, now, 0.02)
            this.oscillator.stop(now + 0.08)
        } catch (error) {
            void error
        }
        this.oscillator = null
        this.gain = null
    }

    playSuper(power = 1) {
        const context = this.getContext()
        if (!context) return
        const now = context.currentTime
        const bass = context.createOscillator()
        const bassGain = context.createGain()
        bass.type = 'sine'
        bass.frequency.setValueAtTime(150, now)
        bass.frequency.exponentialRampToValueAtTime(36, now + 0.28)
        bassGain.gain.setValueAtTime(0.2 * Math.min(power, 1.4), now)
        bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34)
        bass.connect(bassGain)
        bassGain.connect(context.destination)
        bass.start(now)
        bass.stop(now + 0.35)
        ;[523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
            const oscillator = context.createOscillator()
            const gain = context.createGain()
            const time = now + index * 0.032
            oscillator.type = 'sine'
            oscillator.frequency.setValueAtTime(frequency, time)
            gain.gain.setValueAtTime(0.001, time)
            gain.gain.linearRampToValueAtTime(0.065, time + 0.02)
            gain.gain.exponentialRampToValueAtTime(0.001, time + 0.38)
            oscillator.connect(gain)
            gain.connect(context.destination)
            oscillator.start(time)
            oscillator.stop(time + 0.4)
        })
    }
}

const soundEngine = new HeartSoundEngine()

function drawBrokenHalf(ctx, particle) {
    const { x, y, side, alpha, rotation, scale } = particle
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.translate(x, y)
    ctx.rotate(rotation)
    ctx.scale(scale, scale)
    ctx.beginPath()
    if (side === 'left') {
        ctx.rect(-30, -30, 30, 60)
    } else {
        ctx.rect(0, -30, 30, 60)
    }
    ctx.clip()
    ctx.beginPath()
    ctx.moveTo(0, 27)
    ctx.bezierCurveTo(-7, 20, -29, 2, -29, -12)
    ctx.bezierCurveTo(-29, -30, -7, -34, 0, -18)
    ctx.bezierCurveTo(7, -34, 29, -30, 29, -12)
    ctx.bezierCurveTo(29, 2, 7, 20, 0, 27)
    const gradient = ctx.createLinearGradient(-25, -25, 25, 25)
    gradient.addColorStop(0, '#e7b7c0')
    gradient.addColorStop(1, '#a96f7d')
    ctx.fillStyle = gradient
    ctx.shadowColor = '#c9919d'
    ctx.shadowBlur = 8
    ctx.fill()
    ctx.restore()
}

export default function HeartFireworksEffect() {
    const canvasRef = useRef(null)
    const [fever, setFever] = useState(false)
    const [comboLabel, setComboLabel] = useState('')


    useEffect(() => {
        const canvas = canvasRef.current
        const context = canvas?.getContext('2d')
        if (!canvas || !context) return undefined

        const hearts = []
        const sparks = []
        const rings = []
        const broken = []
        const chargeSparks = []
        const chargeByElement = new WeakMap()
        let width = window.innerWidth
        let height = window.innerHeight
        let dpr = Math.min(window.devicePixelRatio || 1, 1.25)
        let activeHold = null
        let combo = 0
        let comboTimer = 0
        let feverRainTimer = 0
        let shake = 0
        let frame = 0
        let previous = performance.now()

        const resize = () => {
            width = window.innerWidth
            height = window.innerHeight
            dpr = Math.min(window.devicePixelRatio || 1, 1.25)
            canvas.width = Math.floor(width * dpr)
            canvas.height = Math.floor(height * dpr)
            context.setTransform(dpr, 0, 0, dpr, 0, 0)
        }

        const emojiCache = new Map()
        const getEmojiSprite = (icon, size) => {
            const displaySize = Math.max(16, Math.round(size / 4) * 4)
            const pixelSize = Math.round(displaySize * 1.5)
            const key = `${icon}:${pixelSize}`
            let sprite = emojiCache.get(key)
            if (sprite) return sprite

            const offscreen = document.createElement('canvas')
            const padding = Math.ceil(pixelSize * 0.35)
            offscreen.width = pixelSize + padding * 2
            offscreen.height = pixelSize + padding * 2
            const spriteContext = offscreen.getContext('2d')
            if (!spriteContext) return null
            spriteContext.font = `${pixelSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`
            spriteContext.textAlign = 'center'
            spriteContext.textBaseline = 'middle'
            spriteContext.fillText(icon, offscreen.width / 2, offscreen.height / 2)
            sprite = { canvas: offscreen, width: offscreen.width, height: offscreen.height }
            emojiCache.set(key, sprite)
            return sprite
        }

        for (const icon of HEARTS) {
            for (const size of [16, 20, 24, 28, 32, 36]) getEmojiSprite(icon, size)
        }

        const spawnChargeSpark = (x, y, progress) => {
            const angle = Math.random() * Math.PI * 2
            const distance = 32 + Math.random() * 22
            const sx = x + Math.cos(angle) * distance
            const sy = y + Math.sin(angle) * distance
            if (chargeSparks.length < 28) chargeSparks.push({ x: sx, y: sy, px: sx, py: sy, vx: -Math.cos(angle) * (1.5 + progress * 3), vy: -Math.sin(angle) * (1.5 + progress * 3), life: 0, maxLife: 0.3, color: PALETTE[Math.floor(Math.random() * PALETTE.length)] })
        }

        const explode = (x, y, charge = 0.12) => {
            const isSuper = charge >= 0.38
            const boost = combo >= 10 ? 1.35 : 1
            const amount = Math.min(110, Math.round((22 + charge * 42) * 1.2 * boost))
            const sparkCount = Math.min(150, Math.round((32 + charge * 62) * boost))
            if (rings.length < 10) rings.push({ x, y, radius: isSuper ? 25 : 13, maxRadius: (isSuper ? 245 : 155) * (0.9 + charge * 0.7), alpha: 0.95, color: '#c9919d', lineWidth: isSuper ? 7 : 4 })
            if (isSuper && rings.length < 10) rings.push({ x, y, radius: 8, maxRadius: 190, alpha: 0.8, color: '#fff5f5', lineWidth: 3 })

            for (let index = 0; index < amount; index += 1) {
                const angle = Math.random() * Math.PI * 2
                const speed = (5 + Math.random() * 12) * (0.9 + charge * 1.1) * (isSuper ? 1.2 : 1)
                hearts.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1.8, size: 17 + Math.random() * 19, icon: HEARTS[Math.floor(Math.random() * HEARTS.length)], life: 0, maxLife: 0.9 + Math.random() * 0.75 + charge * 0.4, rotation: (Math.random() - 0.5) * 0.8, vRot: (Math.random() - 0.5) * 0.22, flip: Math.random() * Math.PI * 2, vFlip: (Math.random() - 0.5) * 0.2, alpha: 1, gravity: 0.25, drag: 0.968 })
            }

            for (let index = 0; index < sparkCount; index += 1) {
                const angle = Math.random() * Math.PI * 2
                const speed = (5 + Math.random() * 15) * (0.9 + charge * 1.1)
                sparks.push({ x, y, px: x, py: y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.8, radius: 1.5 + Math.random() * 3, color: PALETTE[Math.floor(Math.random() * PALETTE.length)], alpha: 1, life: 0, maxLife: 0.45 + Math.random() * 0.55, gravity: 0.2, drag: 0.945 })
            }

            if (isSuper) {
                shake = Math.min(8, 3 + charge * 5)
                soundEngine.playSuper(1 + charge * 0.4)
            } else {
                shake = Math.max(shake, 1.4)
                soundEngine.playPop(combo)
            }
        }

        const shatter = (x, y) => {
            broken.push(
                { x, y, side: 'left', alpha: 1, rotation: -0.08, scale: 0.95, vx: -2.1, vy: -1.1, life: 0, maxLife: 0.62 },
                { x, y, side: 'right', alpha: 1, rotation: 0.08, scale: 0.95, vx: 2.1, vy: -0.7, life: 0, maxLife: 0.62 },
            )
            if (rings.length < 10) rings.push({ x, y, radius: 10, maxRadius: 62, alpha: 0.55, color: '#c9919d', lineWidth: 2 })
            soundEngine.playPop(1)
        }

        const onPointerDown = event => {
            const target = event.target?.closest?.('[data-foury-heart]')
            if (!target || event.button > 0) return
            const rect = target.getBoundingClientRect()
            activeHold = { target, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, started: performance.now(), progress: 0 }
            soundEngine.startCharge()
        }

        const onPointerUp = () => {
            if (!activeHold) return
            const progress = Math.min(1, (performance.now() - activeHold.started) / 1400)
            chargeByElement.set(activeHold.target, progress)
            soundEngine.stopCharge()
            activeHold = null
        }

        const onPointerCancel = () => {
            soundEngine.stopCharge()
            activeHold = null
        }

        const onHeartEffect = event => {
            const { action, x, y, source } = event.detail || {}
            if (!Number.isFinite(x) || !Number.isFinite(y)) return
            if (action === 'remove') {
                shatter(x, y)
                return
            }
            if (action !== 'add') return
            const charge = source && chargeByElement.has(source) ? chargeByElement.get(source) : 0.12
            if (source) chargeByElement.delete(source)
            combo += 1
            comboTimer = 3.2
            const isFever = combo >= 10
            setFever(isFever)
            setComboLabel(combo >= 2 ? `x${combo}` : '')
            explode(x, y, charge)
        }

        window.addEventListener('resize', resize)
        document.addEventListener('pointerdown', onPointerDown, true)
        window.addEventListener('pointerup', onPointerUp, true)
        window.addEventListener('pointercancel', onPointerCancel, true)
        window.addEventListener('foury:heart-effect', onHeartEffect)
        resize()

        const animate = now => {
            if (document.hidden) {
                previous = now
                frame = requestAnimationFrame(animate)
                return
            }
            const dt = Math.min((now - previous) / 1000, 0.05)
            previous = now
            const scale = dt * 60
            context.clearRect(0, 0, width, height)

            if (activeHold) {
                activeHold.progress = Math.min(1, (now - activeHold.started) / 1400)
                soundEngine.updateCharge(activeHold.progress)
                if (Math.floor(now / 32) !== Math.floor((now - dt * 1000) / 32)) {
                    spawnChargeSpark(activeHold.x, activeHold.y, activeHold.progress)
                }
                context.save()
                context.beginPath()
                context.arc(activeHold.x, activeHold.y, 25 + activeHold.progress * 13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * activeHold.progress)
                context.strokeStyle = '#c9919d'
                context.lineWidth = 3 + activeHold.progress * 2
                context.lineCap = 'round'
                context.shadowColor = '#c9919d'
                context.shadowBlur = 14 + activeHold.progress * 12
                context.stroke()
                context.restore()
            }

            if (comboTimer > 0) {
                comboTimer = Math.max(0, comboTimer - dt)
                if (comboTimer === 0) {
                    combo = 0
                    setComboLabel('')
                    setFever(false)
                }
            }

            if (combo >= 10) {
                feverRainTimer += dt
                if (feverRainTimer > 0.28 && hearts.length < 150) {
                    feverRainTimer = 0
                    hearts.push({ x: Math.random() * width, y: -20, vx: (Math.random() - 0.5) * 1.5, vy: 2.5 + Math.random() * 2, size: 15 + Math.random() * 12, icon: HEARTS[Math.floor(Math.random() * HEARTS.length)], life: 0, maxLife: 1.8, rotation: 0, vRot: (Math.random() - 0.5) * 0.08, flip: 0, vFlip: 0.08, alpha: 0.8, gravity: 0.03, drag: 0.995 })
                }
            }

            for (let index = rings.length - 1; index >= 0; index -= 1) {
                const ring = rings[index]
                ring.radius += (ring.maxRadius - ring.radius) * 0.14 * scale
                ring.alpha -= 0.032 * scale
                ring.lineWidth *= Math.pow(0.92, scale)
                if (ring.alpha <= 0.01) { rings[index] = rings[rings.length - 1]; rings.pop(); continue }
                context.save()
                context.globalAlpha = ring.alpha
                context.strokeStyle = ring.color
                context.lineWidth = Math.max(0.5, ring.lineWidth)
                context.shadowColor = ring.color
                context.shadowBlur = 5
                context.beginPath()
                context.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2)
                context.stroke()
                context.restore()
            }

            for (let index = sparks.length - 1; index >= 0; index -= 1) {
                const spark = sparks[index]
                spark.life += dt
                if (spark.life >= spark.maxLife) { sparks[index] = sparks[sparks.length - 1]; sparks.pop(); continue }
                spark.px = spark.x
                spark.py = spark.y
                spark.vx *= Math.pow(spark.drag, scale)
                spark.vy = spark.vy * Math.pow(spark.drag, scale) + spark.gravity * scale
                spark.x += spark.vx * scale
                spark.y += spark.vy * scale
                context.save()
                context.globalAlpha = 1 - spark.life / spark.maxLife
                context.strokeStyle = spark.color
                context.lineWidth = Math.max(0.8, spark.radius * (1 - spark.life / spark.maxLife))
                context.lineCap = 'round'
                context.shadowColor = spark.color
                context.shadowBlur = 0
                context.beginPath()
                context.moveTo(spark.px, spark.py)
                context.lineTo(spark.x, spark.y)
                context.stroke()
                context.restore()
            }

            for (let index = chargeSparks.length - 1; index >= 0; index -= 1) {
                const spark = chargeSparks[index]
                spark.life += dt
                if (spark.life >= spark.maxLife) { chargeSparks[index] = chargeSparks[chargeSparks.length - 1]; chargeSparks.pop(); continue }
                spark.px = spark.x
                spark.py = spark.y
                spark.x += spark.vx * scale
                spark.y += spark.vy * scale
                context.save()
                context.globalAlpha = 1 - spark.life / spark.maxLife
                context.strokeStyle = spark.color
                context.lineWidth = 2
                context.beginPath()
                context.moveTo(spark.px, spark.py)
                context.lineTo(spark.x, spark.y)
                context.stroke()
                context.restore()
            }

            for (let index = hearts.length - 1; index >= 0; index -= 1) {
                const heart = hearts[index]
                heart.life += dt
                if (heart.life >= heart.maxLife) { hearts[index] = hearts[hearts.length - 1]; hearts.pop(); continue }
                heart.vx *= Math.pow(heart.drag, scale)
                heart.vy = heart.vy * Math.pow(heart.drag, scale) + heart.gravity * scale
                heart.x += heart.vx * scale
                heart.y += heart.vy * scale
                heart.rotation += heart.vRot * scale
                heart.flip += heart.vFlip * scale
                const progress = heart.life / heart.maxLife
                const alpha = progress < 0.65 ? 1 : 1 - (progress - 0.65) / 0.35
                const popScale = progress < 0.14 ? 0.35 + (progress / 0.14) * 0.78 : 1.13 - progress * 0.25
                context.save()
                context.globalAlpha = Math.max(0, alpha * heart.alpha)
                context.translate(heart.x, heart.y)
                context.rotate(heart.rotation)
                context.scale(Math.cos(heart.flip) * popScale, popScale)
                const sprite = getEmojiSprite(heart.icon, heart.size)
                if (sprite) {
                    const drawSize = Math.round(heart.size / 4) * 4
                    const padding = Math.ceil(drawSize * 1.5 * 0.35)
                    const spriteSize = drawSize * 1.5 + padding * 2
                    context.drawImage(sprite.canvas, -spriteSize / 2, -spriteSize / 2, spriteSize, spriteSize)
                }
                context.restore()
            }

            for (let index = broken.length - 1; index >= 0; index -= 1) {
                const half = broken[index]
                half.life += dt
                if (half.life >= half.maxLife) { broken[index] = broken[broken.length - 1]; broken.pop(); continue }
                half.x += half.vx * scale
                half.y += half.vy * scale
                half.vy += 0.12 * scale
                half.rotation += (half.side === 'left' ? -0.025 : 0.025) * scale
                half.alpha = 1 - half.life / half.maxLife
                half.scale = 0.95 + half.life * 0.12
                drawBrokenHalf(context, half)
            }

            if (shake > 0.1) {
                const amount = shake
                canvas.style.transform = `translate3d(${(Math.random() - 0.5) * amount}px, ${(Math.random() - 0.5) * amount}px, 0)`
                shake *= Math.pow(0.84, scale)
            } else {
                shake = 0
                canvas.style.transform = ''
            }

            frame = requestAnimationFrame(animate)
        }

        frame = requestAnimationFrame(animate)
        return () => {
            cancelAnimationFrame(frame)
            window.removeEventListener('resize', resize)
            document.removeEventListener('pointerdown', onPointerDown, true)
            window.removeEventListener('pointerup', onPointerUp, true)
            window.removeEventListener('pointercancel', onPointerCancel, true)
            window.removeEventListener('foury:heart-effect', onHeartEffect)
            soundEngine.stopCharge()
            emojiCache.clear()
            canvas.style.transform = ''
        }
    }, [])

    return (
        <>
            <canvas
                ref={canvasRef}
                aria-hidden="true"
                style={{
                    position: 'fixed',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    zIndex: 1200,
                    pointerEvents: 'none',
                }}
            />
            {(comboLabel || fever) && (
                <div style={{ position: 'fixed', top: 94, right: 18, zIndex: 1201, pointerEvents: 'none', color: '#a96f7d', fontWeight: 800, fontSize: 13, textShadow: '0 1px 8px #fff' }}>
                    {fever ? '🔥 FEVER MODE ' : 'COMBO '}{comboLabel}
                </div>
            )}
        </>
    )
}
