import { isPast } from '../../lib/clinicTime'
import type { TimeSlot } from '../../types'

/** A slot can be booked if the clinic says it is free and it hasn't started yet. */
export const isBookable = (slot: TimeSlot, now: number) => slot.isOpen && !isPast(slot.startsAt, now)
