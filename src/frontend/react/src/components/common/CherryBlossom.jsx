import '../../styles/animation/CherryBlossom.css'

const PETAL_COUNT = 28

export default function CherryBlossom() {
    return (
        <div className="foury-petal-layer" aria-hidden="true">
            {Array.from({ length: PETAL_COUNT }, (_, index) => {
                const size = 4 + (index % 4) // Nhỏ xinh từ 4px -> 7px
                return (
                    <span
                        key={index}
                        className="foury-cherry-petal"
                        style={{
                            '--petal-left': `${(index * 47 + 13) % 100}%`,
                            '--petal-size': `${size}px`,
                            '--petal-delay': `${-(index * 0.45) % 8}s`,
                            '--petal-duration': `${3.5 + (index % 5) * 0.7}s`,
                            '--petal-drift': `${(index % 2 ? 1 : -1) * (12 + (index % 20))}px`,
                            '--petal-rotate': `${(index * 37) % 360}deg`,
                        }}
                    />
                )
            })}
        </div>
    )
}