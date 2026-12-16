import { useEffect } from 'react'
import type { RefObject } from 'react'

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

/**
 * Elements Tab can reach, in order. Leaves out roving-tabindex options
 * (tabindex -1), hidden elements, and buttons disabled by a parent fieldset.
 */
function tabbableIn(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (element) => element.tabIndex >= 0 && !element.matches(':disabled') && !element.closest('[hidden], [inert]'),
  )
}

/**
 * While active: moves focus into the container (to `[data-autofocus]` if present),
 * keeps Tab and Shift+Tab inside it, and gives focus back to whatever had it before
 * (the "Book" button) when it deactivates.
 */
export function useFocusTrap(containerRef: RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    const container = containerRef.current
    if (!active || !container) return

    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const initial = container.querySelector<HTMLElement>('[data-autofocus]') ?? tabbableIn(container)[0] ?? container
    initial.focus({ preventScroll: true })

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Tab' || !container) return
      const items = tabbableIn(container)
      if (items.length === 0) {
        event.preventDefault()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const current = document.activeElement
      const outside = !container.contains(current)

      if (event.shiftKey && (current === first || current === container || outside)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (current === last || outside)) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      // Wait until the other effects have cleaned up: the page behind the modal is still
      // `inert` at this moment, and browsers ignore focus() on inert elements.
      queueMicrotask(() => {
        if (previouslyFocused?.isConnected) previouslyFocused.focus({ preventScroll: true })
      })
    }
  }, [active, containerRef])
}
