
export function triggerHeartEffect(element, action) {
    if (!element || !['add', 'remove'].includes(action)) return

    const rect = element.getBoundingClientRect()

    window.dispatchEvent(
        new CustomEvent('foury:heart-effect', {
            detail: {
                action,
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
                source: element,
            },
        })
    )
}
