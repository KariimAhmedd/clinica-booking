import { describe, expect, it } from 'vitest'
import type { Clinic, Doctor } from '../../types'
import { bookingReducer, initialBookingState } from './bookingReducer'
import type { BookingState } from './bookingReducer'

const clinic = (id: string, nextSlotAt: string | null): Clinic => ({
  id,
  name: `Clinic ${id}`,
  area: '',
  address: '',
  code: id,
  doctorHisId: '1',
  nextSlotAt,
})

const doctor: Doctor = {
  id: 'd1',
  name: 'Dr. Test',
  title: 'Specialist',
  specialty: 'General',
  photoUrl: null,
  languages: [],
  clinics: [clinic('A', '2027-01-20T06:00:00Z'), clinic('B', '2027-01-15T06:00:00Z'), clinic('C', null)],
  nextAvailableAt: '2027-01-15T06:00:00Z',
}

const chosen: BookingState = { clinicId: 'B', date: '2027-01-15', slotId: 's1', submit: { status: 'idle' } }

describe('initialBookingState', () => {
  it('starts at the clinic where the doctor is free soonest', () => {
    expect(initialBookingState({ doctor }).clinicId).toBe('B')
  })

  it('starts at the clinic chosen in the list filters, if the doctor works there', () => {
    expect(initialBookingState({ doctor, preferredClinic: 'Clinic A' }).clinicId).toBe('A')
    expect(initialBookingState({ doctor, preferredClinic: 'Elsewhere' }).clinicId).toBe('B')
  })
})

describe('bookingReducer', () => {
  it('clears the day and time when the clinic changes', () => {
    expect(bookingReducer(chosen, { type: 'clinicSelected', clinicId: 'A' })).toEqual({
      clinicId: 'A',
      date: null,
      slotId: null,
      submit: { status: 'idle' },
    })
  })

  it('clears the time when the day changes, but not when the same day is picked again', () => {
    expect(bookingReducer(chosen, { type: 'daySelected', date: '2027-01-16' }).slotId).toBeNull()
    expect(bookingReducer(chosen, { type: 'daySelected', date: '2027-01-15' })).toBe(chosen)
  })

  it('keeps the error on screen but drops the time when the slot was taken', () => {
    const error = new Error('taken')
    const failed = bookingReducer(chosen, { type: 'submitFailed', error })
    const next = bookingReducer(failed, { type: 'slotLost' })
    expect(next.slotId).toBeNull()
    expect(next.submit).toEqual({ status: 'failed', error })
  })

  it('clears an old error when a new time is chosen', () => {
    const failed = bookingReducer(chosen, { type: 'submitFailed', error: new Error('x') })
    expect(bookingReducer(failed, { type: 'slotSelected', slotId: 's2' }).submit).toEqual({ status: 'idle' })
  })
})
