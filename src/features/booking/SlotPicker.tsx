import { CalendarX, CircleExclamationPoint, Clock, Moon, Sun, Sunrise } from 'lucide-react'
import type { ReactNode } from 'react'
import { describeError } from '../../api'
import { Button } from '../../components/ui/Button'
import { Notice } from '../../components/ui/Notice'
import { Skeleton } from '../../components/ui/Skeleton'
import type { AsyncResult } from '../../hooks/useAsync'
import { useRadioGroup } from '../../hooks/useRadioGroup'
import { dayPeriodOf, formatTime } from '../../lib/clinicTime'
import type { DayPeriod } from '../../lib/clinicTime'
import type { TimeSlot } from '../../types'
import { isBookable } from './slots'
import styles from './SlotPicker.module.css'

interface SlotPickerProps {
  slots: AsyncResult<TimeSlot[]>
  selectedSlotId: string | null
  onSelect: (slotId: string) => void
  /** Current time; slots that have started are shown as unavailable. */
  now: number
}

const PERIODS: Array<{ id: DayPeriod; label: string; icon: ReactNode }> = [
  { id: 'morning', label: 'Morning', icon: <Sunrise size={16} /> },
  { id: 'afternoon', label: 'Afternoon', icon: <Sun size={16} /> },
  { id: 'evening', label: 'Evening', icon: <Moon size={16} /> },
]

interface SlotGroupProps {
  period: (typeof PERIODS)[number]
  slots: TimeSlot[]
  now: number
  selectedSlotId: string | null
  onSelect: (slotId: string) => void
}

/** One period of the day. Each period is its own radio group (one Tab stop, arrow keys inside). */
function SlotGroup({ period, slots, now, selectedSlotId, onSelect }: SlotGroupProps) {
  const bookable = new Set(slots.filter((slot) => isBookable(slot, now)).map((slot) => slot.id))
  const radio = useRadioGroup({
    ids: slots.map((slot) => slot.id),
    selectedId: selectedSlotId,
    onSelect,
    isDisabled: (id) => !bookable.has(id),
  })
  const headingId = `period-${period.id}`
  const openCount = bookable.size

  return (
    <div className={styles.group}>
      <div className={styles.groupHeader}>
        <span className={styles.groupIcon} aria-hidden="true">
          {period.icon}
        </span>
        <span id={headingId} className={styles.groupLabel}>
          {period.label}
        </span>
        <span className={styles.groupCount}>{openCount === 0 ? 'Fully booked' : `${openCount} open`}</span>
      </div>
      <div role="radiogroup" aria-labelledby={headingId} className={styles.grid}>
        {slots.map((slot) => {
          const time = formatTime(slot.startsAt)
          const unavailable = !bookable.has(slot.id)
          return (
            <button
              key={slot.id}
              type="button"
              className={styles.slot}
              disabled={unavailable}
              aria-label={unavailable ? `${time}, unavailable` : time}
              {...radio(slot.id)}
            >
              {time}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function SlotPicker({ slots, selectedSlotId, onSelect, now }: SlotPickerProps) {
  if (slots.status === 'idle') {
    return (
      <p className={styles.placeholder}>
        <Clock size={18} aria-hidden="true" />
        Choose a day to see available times.
      </p>
    )
  }

  if (slots.status === 'loading') {
    return (
      <div className={styles.grid} aria-busy="true">
        <span className="sr-only">Loading times</span>
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} height="2.75rem" radius="10px" />
        ))}
      </div>
    )
  }

  if (slots.status === 'error') {
    return (
      <Notice
        compact
        tone="danger"
        role="alert"
        icon={<CircleExclamationPoint size={18} />}
        title="Couldn’t load times"
        action={
          <Button variant="secondary" onClick={slots.reload}>
            Retry
          </Button>
        }
      >
        {describeError(slots.error)}
      </Notice>
    )
  }

  if (!slots.data.some((slot) => isBookable(slot, now))) {
    return (
      <Notice compact icon={<CalendarX size={18} />} title="This day is fully booked">
        Please choose another day.
      </Notice>
    )
  }

  return (
    <div className={styles.groups}>
      {PERIODS.map((period) => {
        const inPeriod = slots.data.filter((slot) => dayPeriodOf(slot.startsAt) === period.id)
        if (inPeriod.length === 0) return null
        return (
          <SlotGroup
            key={period.id}
            period={period}
            slots={inPeriod}
            now={now}
            selectedSlotId={selectedSlotId}
            onSelect={onSelect}
          />
        )
      })}
    </div>
  )
}
