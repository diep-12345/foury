import { Component, createRef } from 'react'

export default class PageTransition extends Component {
    constructor(props) {
        super(props)
        this.contentRef = createRef()
        this.exitOverlayRef = createRef()
        this.exitTimer = null
        this.state = {
            hasTransitioned: false,
        }
    }

    getSnapshotBeforeUpdate(prevProps) {
        if (prevProps.transitionKey === this.props.transitionKey) {
            return null
        }

        const currentNode = this.contentRef.current
        if (!currentNode || !currentNode.firstChild) {
            return null
        }

        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
            return null
        }

        return {
            clone: currentNode.cloneNode(true),
        }
    }

    componentDidUpdate(prevProps, _prevState, snapshot) {
        if (prevProps.transitionKey === this.props.transitionKey) {
            return
        }

        if (!this.state.hasTransitioned) {
            this.setState({ hasTransitioned: true })
        }

        const overlay = this.exitOverlayRef.current
        if (!overlay) return

        this.clearExitOverlay()

        if (!snapshot?.clone) {
            return
        }

        snapshot.clone.classList.remove('page-transition-enter')
        snapshot.clone.removeAttribute('id')
        overlay.appendChild(snapshot.clone)
        overlay.classList.add('is-exiting')

        const handleEnd = () => {
            this.clearExitOverlay()
        }

        overlay.addEventListener('animationend', handleEnd, { once: true })
        this.exitTimer = window.setTimeout(handleEnd, 220)
    }

    componentWillUnmount() {
        this.clearExitOverlay()
    }

    clearExitOverlay() {
        if (this.exitTimer !== null) {
            window.clearTimeout(this.exitTimer)
            this.exitTimer = null
        }

        const overlay = this.exitOverlayRef.current
        if (!overlay) return

        overlay.classList.remove('is-exiting')
        overlay.replaceChildren()
    }

    render() {
        const { transitionKey, children } = this.props
        const { hasTransitioned } = this.state

        return (
            <div className="page-transition-stage">
                <div
                    ref={this.exitOverlayRef}
                    className="page-transition-exit"
                    aria-hidden="true"
                />
                <div
                    key={transitionKey}
                    ref={this.contentRef}
                    className={
                        hasTransitioned
                            ? 'page-transition-panel page-transition-enter'
                            : 'page-transition-panel'
                    }
                >
                    {children}
                </div>
            </div>
        )
    }
}
