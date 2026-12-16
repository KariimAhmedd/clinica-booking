import { describe, expect, it } from 'vitest'
import {
  addDays,
  dayPeriodOf,
  formatDay,
  formatDayLong,
  formatNextSlot,
  formatTime,
  isPast,
  todayInClinic,
} from './clinicTime'

describe('clinic time (Asia/Dubai, UTC+4)', () => {
  it('formats days as "Fri, 15 Jan 2027"', () => {
    expect(formatDay('2027-01-15')).toBe('Fri, 15 Jan 2027')
    expect(formatDayLong('2027-01-15')).toBe('Friday, 15 January 2027')
  })

  it('formats UTC slot times in clinic time as "2:30 PM"', () => {
    expect(formatTime('2027-01-15T10:30:00Z')).toBe('2:30 PM')
    expect(formatTime('2027-01-15T05:05:00Z')).toBe('9:05 AM')
  })

  it('uses the clinic date, not the UTC date, near midnight', () => {
    expect(todayInClinic(new Date('2027-01-14T19:59:00Z'))).toBe('2027-01-14')
    expect(todayInClinic(new Date('2027-01-14T20:00:00Z'))).toBe('2027-01-15')
  })

  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28')
  })

  it('groups times into morning, afternoon and evening', () => {
    expect(dayPeriodOf('2027-01-15T07:59:00Z')).toBe('morning') // 11:59 AM
    expect(dayPeriodOf('2027-01-15T08:00:00Z')).toBe('afternoon') // 12:00 PM
    expect(dayPeriodOf('2027-01-15T12:59:00Z')).toBe('afternoon') // 4:59 PM
    expect(dayPeriodOf('2027-01-15T13:00:00Z')).toBe('evening') // 5:00 PM
  })

  it('describes the next opening relative to today', () => {
    const now = new Date('2027-01-14T06:00:00Z') // Thu 10:00 AM
    expect(formatNextSlot('2027-01-14T12:20:00Z', now)).toBe('Today at 4:20 PM')
    expect(formatNextSlot('2027-01-15T05:00:00Z', now)).toBe('Tomorrow at 9:00 AM')
    expect(formatNextSlot('2027-01-18T05:00:00Z', now)).toBe('Mon, 18 Jan at 9:00 AM')
    expect(formatNextSlot('2028-01-03T05:00:00Z', now)).toBe('Mon, 3 Jan 2028 at 9:00 AM')
  })

  it('treats a slot that has started as past', () => {
    const now = new Date('2027-01-14T06:00:00Z')
    expect(isPast('2027-01-14T06:00:00Z', now)).toBe(true)
    expect(isPast('2027-01-14T06:15:00Z', now)).toBe(false)
  })
})
