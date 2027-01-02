export default function AuthCat({ state = 'idle' }) {
    const isPeeking = state === 'peek' || state === 'watching' || state === 'happy'

    return (
        <div className={`foury-cat-wrap is-${state}`} aria-hidden="true">
            <img
                className={`foury-cat-image foury-cat-cover${isPeeking ? ' is-hidden' : ''}`}
                src="/images/foury-auth-cat-cover.png"
                alt=""
                draggable="false"
            />
            <img
                className={`foury-cat-image foury-cat-peek${isPeeking ? ' is-visible' : ''}`}
                src="/images/foury-auth-cat-peek.png"
                alt=""
                draggable="false"
            />
        </div>
    )
}
