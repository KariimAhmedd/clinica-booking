import { CalendarX, ChevronLeft, ChevronRight, CircleExclamationPoint } from 'lucide-react'
import { useEffect, useState } from 'react'
import { BOOKING_WINDOW_DAYS, describeError } from '../../api'
import { Button } from '../../components/ui/Button'
import { Notice } from '../../components/ui/Notice'
import { Skeleton } from '../../components/ui/Skeleton'
import type { AsyncResult } from '../../hooks/useAsync'
import { useRadioGroup } from '../../hooks/useRadioGroup'
import { dayParts } from '../../lib/clinicTime'
import type { AvailableDay } from '../../types'
import styles from './DayPicker.module.css'

interface DayPickerProps {
  days: AsyncResult<AvailableDay[]>
  selectedDate: string | null
  onSelect: (date: string) => void
  labelledBy: string
  /** Shown when there are no days, e.g. "Try another clinic above." */
  emptyHint: string
}

/** Tracks whether a horizontal scroller can scroll further left or right. */
function useScrollEdges(element: HTMLElement | null) {
  const [edges, setEdges] = useState({ start: true, end: true })

  useEffect(() => {
    if (!element) return
    const update = () =>
      setEdges({
        start: element.scrollLeft <= 1,
        end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 1,
      })
    update()
    element.addEventListener('scroll', update, { passive: true })
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)
    observer?.observe(element)
    return () => {
      element.removeEventListener('scroll', update)
      observer?.disconnect()
    }
  }, [element])

  return edges
}

function DayOptions({ days, selectedDate, onSelect, labelledBy }: Omit<DayPickerProps, 'days' | 'emptyHint'> & { days: AvailableDay[] }) {
  const [track, setTrack] = useState<HTMLDivElement | null>(null)
  const edges = useScrollEdges(track)
  const radio = useRadioGroup({ ids: days.map((day) => day.date), selectedId: selectedDate, onSelect })

  // Keep the chosen day in view, also when it was chosen with the arrow keys.
  useEffect(() => {
    const chosen = track?.querySelector<HTMLElement>('[aria-checked="true"]')
    chosen?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
  }, [selectedDate, track])

  const scroll = (direction: -1 | 1) => track?.scrollBy({ left: direction * track.clientWidth * 0.8, behavior: 'smooth' })

  return (
    <div className={styles.scroller} data-start={edges.start} data-end={edges.end}>
      <button
        type="button"
        className={`${styles.arrow} ${styles.arrowStart}`}
        onClick={() => scroll(-1)}
        tabIndex={-1}
        aria-hidden="true"
        // A pointer shortcut only (keyboard users use the arrow keys), so a click shouldn't take focus.
        onMouseDown={(event) => event.preventDefault()}
        hidden={edges.start}
      >
        <ChevronLeft size={18} />
      </button>

      <div ref={setTrack} role="radiogroup" aria-labelledby={labelledBy} className={styles.track}>
        {days.map((day) => {
          const parts = dayParts(day.date)
          const slots = `${day.slotCount} ${day.slotCount === 1 ? 'slot' : 'slots'}`
          return (
            <button
              key={day.date}
              type="button"
              className={styles.day}
              aria-label={`${parts.weekdayLong}, ${parts.day} ${parts.monthLong} ${parts.year}, ${slots}`}
              {...radio(day.date)}
            >
              <span className={styles.weekday}>{parts.weekday}</span>
              <span className={styles.date}>{parts.day}</span>
              <span className={styles.month}>
                {parts.month} {parts.year}
              </span>
              <span className={styles.count}>{slots}</span>
            </button>
          )
        })}
      </div>

      <button
        type="button"
        className={`${styles.arrow} ${styles.arrowEnd}`}
        onClick={() => scroll(1)}
        tabIndex={-1}
        aria-hidden="true"
        // A pointer shortcut only (keyboard users use the arrow keys), so a click shouldn't take focus.
        onMouseDown={(event) => event.preventDefault()}
        hidden={edges.end}
      >
        <ChevronRight size={18} />
      </button>
    </div>
  )
}

export function DayPicker({ days, selectedDate, onSelect, labelledBy, emptyHint }: DayPickerProps) {
  if (days.status === 'loading' || days.status === 'idle') {
    return (
      <div className={styles.scroller} data-start="true" data-end="true">
        <div className={styles.track} aria-busy="true">
          <span className="sr-only">Loading available days</span>
          {Array.from({ length: 7 }, (_, index) => (
            <Skeleton key={index} className={styles.daySkeleton} width="4.75rem" height="6rem" radius="12px" />
          ))}
        </div>
      </div>
    )
  }

  if (days.status === 'error') {
    return (
      <Notice
        compact
        tone="danger"
        role="alert"
        icon={<CircleExclamationPoint size={18} />}
        title="Couldn’t load available days"
        action={
          <Button variant="secondary" onClick={days.reload}>
            Retry
          </Button>
        }
      >
        {describeError(days.error)}
      </Notice>
    )
  }

  if (days.data.length === 0) {
    return (
      <Notice compact icon={<CalendarX size={18} />} title={`No open days in the next ${BOOKING_WINDOW_DAYS} days`}>
        {emptyHint}
      </Notice>
    )
  }

  return <DayOptions days={days.data} selectedDate={selectedDate} onSelect={onSelect} labelledBy={labelledBy} />
}
