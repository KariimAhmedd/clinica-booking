import { useCallback, useRef } from 'react'
import type { KeyboardEvent } from 'react'

interface Options {
  ids: string[]
  selectedId: string | null
  onSelect: (id: string) => void
  isDisabled?: (id: string) => boolean
}

const NEXT_KEYS = new Set(['ArrowRight', 'ArrowDown'])
const PREVIOUS_KEYS = new Set(['ArrowLeft', 'ArrowUp'])

/**
 * Keyboard behaviour of a radio group (WAI-ARIA pattern) for a set of buttons:
 * the group is one Tab stop, and arrow keys, Home and End move and select.
 * Returns props to spread on each option button.
 */
export function useRadioGroup({ ids, selectedId, onSelect, isDisabled = () => false }: Options) {
  const elements = useRef(new Map<string, HTMLButtonElement>())
  const enabled = ids.filter((id) => !isDisabled(id))
  const tabStop = selectedId && enabled.includes(selectedId) ? selectedId : enabled[0]

  const moveTo = useCallback(
    (id: string | undefined) => {
      if (!id) return
      onSelect(id)
      elements.current.get(id)?.focus()
    },
    [onSelect],
  )

  return (id: string) => ({
    ref: (element: HTMLButtonElement | null) => {
      if (element) elements.current.set(id, element)
      else elements.current.delete(id)
    },
    role: 'radio' as const,
    'aria-checked': id === selectedId,
    tabIndex: id === tabStop ? 0 : -1,
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
      const index = enabled.indexOf(id)
      let target: string | undefined
      if (NEXT_KEYS.has(event.key)) target = enabled[(index + 1) % enabled.length]
      else if (PREVIOUS_KEYS.has(event.key)) target = enabled[(index - 1 + enabled.length) % enabled.length]
      else if (event.key === 'Home') target = enabled[0]
      else if (event.key === 'End') target = enabled[enabled.length - 1]
      else return
      event.preventDefault()
      moveTo(target)
    },
    onClick: () => onSelect(id),
  })
}
