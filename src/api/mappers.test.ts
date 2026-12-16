import { describe, expect, it } from 'vitest'
import { specialtyFromTitle, toAvailableDays, toTimeSlot } from './mappers'
import type { MedcareAvailabilityResponse, MedcareDayAvailability, MedcareSlot } from './medcare.types'

const day = (date: string, offline: number): MedcareDayAvailability => ({
  date,
  availableOnlineSlots: false,
  availableOfflineSlots: offline > 0,
  availableWalkInSlots: false,
  numberOfOnlineSlots: 0,
  numberOfOfflineSlots: offline,
  numberOfWalkInSlots: 0,
  slotTypeAvailabilityOrder: ['offline'],
})

const response: MedcareAvailabilityResponse = {
  facility: [
    { facilityRegistrationNumber: 'TM', slotAvailability: [day('2027-01-16', 4), day('2027-01-13', 6), day('2027-01-14', 0), day('2027-01-15', 2)] },
    { facilityRegistrationNumber: 'AS', slotAvailability: [day('2027-01-15', 9)] },
  ],
  anySlotAvailable: true,
  allowedNumberOfDays: 30,
  slotNotAvailableMessage: '',
}

describe('toAvailableDays', () => {
  it('keeps only open days of the chosen clinic from today on, in date order', () => {
    expect(toAvailableDays(response, 'TM', '2027-01-14')).toEqual([
      { date: '2027-01-15', slotCount: 2 },
      { date: '2027-01-16', slotCount: 4 },
    ])
  })

  it('returns no days for a clinic missing from the response', () => {
    expect(toAvailableDays(response, 'XX', '2027-01-14')).toEqual([])
  })
})

describe('toTimeSlot', () => {
  const slot = (statusText: string): MedcareSlot => ({
    slotId: 's1',
    startTime: '2027-01-15T06:00:00Z',
    endTime: '2027-01-15T06:20:00Z',
    facilityRegistrationNumber: 'TM',
    appointmentMode: ['offline'],
    statusText,
    doctorHisId: '1',
    slotTime: '06:00',
    isWalkIn: false,
  })

  it('maps the slot and marks only "Available" ones as open', () => {
    expect(toTimeSlot(slot('Available'))).toEqual({
      id: 's1',
      startsAt: '2027-01-15T06:00:00Z',
      endsAt: '2027-01-15T06:20:00Z',
      isOpen: true,
    })
    expect(toTimeSlot(slot('Booked')).isOpen).toBe(false)
  })
})

describe('specialtyFromTitle', () => {
  it('drops the rank and spells out "&", so it groups with the same specialty', () => {
    expect(specialtyFromTitle('Consultant Oral & Maxillofacial Surgery')).toBe('Oral and Maxillofacial Surgery')
    expect(specialtyFromTitle('Professor and Consultant Neonatology')).toBe('Neonatology')
    expect(specialtyFromTitle('Specialist Paediatric ENT')).toBe('Paediatric ENT')
  })
})
