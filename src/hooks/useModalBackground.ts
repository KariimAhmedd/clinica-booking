import { useEffect } from 'react'

/**
 * While a modal is open: the page behind it can't scroll, and the app root is
 * `inert`, so screen readers and the keyboard can't reach it. The modal itself is
 * rendered outside the root (in a portal), so it stays usable.
 */
export function useModalBackground(active: boolean, rootId = 'root') {
  useEffect(() => {
    if (!active) return
    const root = document.getElementById(rootId)
    const { body } = document
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
    const previous = { overflow: body.style.overflow, paddingRight: body.style.paddingRight }

    body.style.overflow = 'hidden'
    // Keep the layout from shifting when the scrollbar disappears.
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`
    root?.setAttribute('inert', '')

    return () => {
      body.style.overflow = previous.overflow
      body.style.paddingRight = previous.paddingRight
      root?.removeAttribute('inert')
    }
  }, [active, rootId])
}
