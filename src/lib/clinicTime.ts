/**
 * Date and time helpers. Every clinic is in the UAE, so times are always shown
 * in Dubai time, whatever the visitor's own time zone is. The API sends UTC.
 *
 * Calendar days ("2027-01-15") are plain strings with no time zone; they are
 * formatted in UTC so they never shift by a day.
 */

export const CLINIC_TIME_ZONE = 'Asia/Dubai'

type Parts = Partial<Record<Intl.DateTimeFormatPartTypes, string>>

function partsOf(format: Intl.DateTimeFormat, date: Date): Parts {
  const parts: Parts = {}
  for (const part of format.formatToParts(date)) parts[part.type] = part.value
  return parts
}

const clinicDayFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: CLINIC_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const clinicHourFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: CLINIC_TIME_ZONE,
  hour: 'numeric',
  hourCycle: 'h23',
})

const clinicTimeFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: CLINIC_TIME_ZONE,
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
})

const calendar = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options })

const weekdayShort = calendar({ weekday: 'short' })
const weekdayLong = calendar({ weekday: 'long' })
const monthShort = calendar({ month: 'short' })
const monthLong = calendar({ month: 'long' })

/** The clinic's calendar day for a moment in time, as YYYY-MM-DD. */
export function clinicDateOf(moment: Date | string | number): string {
  const { year, month, day } = partsOf(clinicDayFormat, new Date(moment))
  return `${year}-${month}-${day}`
}

export function todayInClinic(now: Date | number = Date.now()): string {
  return clinicDateOf(now)
}

export function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

export interface DayParts {
  weekday: string
  weekdayLong: string
  day: string
  month: string
  monthLong: string
  year: string
}

export function dayParts(date: string): DayParts {
  const value = new Date(`${date}T00:00:00Z`)
  return {
    weekday: weekdayShort.format(value),
    weekdayLong: weekdayLong.format(value),
    day: String(value.getUTCDate()),
    month: monthShort.format(value),
    monthLong: monthLong.format(value),
    year: String(value.getUTCFullYear()),
  }
}

/** "Fri, 15 Jan 2027" */
export function formatDay(date: string): string {
  const p = dayParts(date)
  return `${p.weekday}, ${p.day} ${p.month} ${p.year}`
}

/** "Friday, 15 January 2027" */
export function formatDayLong(date: string): string {
  const p = dayParts(date)
  return `${p.weekdayLong}, ${p.day} ${p.monthLong} ${p.year}`
}

/** "2:30 PM" in clinic time. */
export function formatTime(moment: string | Date): string {
  // Newer ICU versions put a narrow no-break space before AM/PM. Use a plain space.
  return clinicTimeFormat.format(new Date(moment)).replace(/\s/g, ' ')
}

export type DayPeriod = 'morning' | 'afternoon' | 'evening'

export function dayPeriodOf(moment: string | Date): DayPeriod {
  const hour = Number(partsOf(clinicHourFormat, new Date(moment)).hour)
  if (hour < 12) return 'morning'
  if (hour < 17) return 'afternoon'
  return 'evening'
}

/** "Today at 4:20 PM", "Tomorrow at 9:00 AM", "Thu, 17 Dec at 12:00 PM" */
export function formatNextSlot(moment: string, now: Date | number = Date.now()): string {
  const date = clinicDateOf(moment)
  const today = todayInClinic(now)
  const time = formatTime(moment)
  if (date === today) return `Today at ${time}`
  if (date === addDays(today, 1)) return `Tomorrow at ${time}`
  const p = dayParts(date)
  const sameYear = date.slice(0, 4) === today.slice(0, 4)
  return `${p.weekday}, ${p.day} ${p.month}${sameYear ? '' : ` ${p.year}`} at ${time}`
}

export function isPast(moment: string, now: Date | number = Date.now()): boolean {
  return Date.parse(moment) <= new Date(now).getTime()
}
