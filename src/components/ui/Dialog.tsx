import { useEffect, useRef } from 'react'
import type { MouseEvent, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useFocusTrap } from '../../hooks/useFocusTrap'
import { useModalBackground } from '../../hooks/useModalBackground'
import styles from './Dialog.module.css'

interface DialogProps {
  open: boolean
  onClose: () => void
  /** id(s) of the element(s) that name the dialog. */
  labelledBy: string
  children: ReactNode
}

/**
 * Accessible modal: rendered in a portal, closes on Escape and on a click on the
 * backdrop, traps focus inside and returns it to the trigger when closed.
 * On small screens it becomes a bottom sheet (Dialog.module.css).
 */
export function Dialog({ open, onClose, labelledBy, children }: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const pressStartedOnBackdrop = useRef(false)

  useFocusTrap(panelRef, open)
  useModalBackground(open)

  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  // Close only when the press both starts and ends on the backdrop, so selecting
  // text inside the dialog and releasing outside doesn't close it.
  const onBackdropMouseDown = (event: MouseEvent) => {
    pressStartedOnBackdrop.current = event.target === event.currentTarget
  }
  const onBackdropClick = (event: MouseEvent) => {
    if (pressStartedOnBackdrop.current && event.target === event.currentTarget) onClose()
    pressStartedOnBackdrop.current = false
  }

  return createPortal(
    // Keyboard users close with Escape or the Close button; the backdrop is a pointer shortcut.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div
      className={styles.backdrop}
      onMouseDown={onBackdropMouseDown}
      onClick={onBackdropClick}
      data-testid="dialog-backdrop"
    >
      <div
        ref={panelRef}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}
