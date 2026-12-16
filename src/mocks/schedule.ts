import type { MedcareDayAvailability, MedcareSlot, MedcareSlotRef } from '../api/medcare.types'
import { addDays, todayInClinic } from '../lib/clinicTime'

/**
 * Simulated clinic schedules for the mock API. Each doctor-and-clinic pair gets a
 * stable weekly pattern from a hash of its ids, so the same doctor always shows the
 * same hours, and dates are always relative to today. Output uses Medcare's shapes.
 */

/** FNV-1a. Same string in, same number out. */
function hash(input: string): number {
  let value = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    value ^= input.charCodeAt(i)
    value = Math.imul(value, 0x01000193)
  }
  return value >>> 0
}

/** A stable number in [0, 1) for a string. */
const unit = (input: string) => hash(input) / 2 ** 32

const SESSION_PATTERNS: Array<Array<[startHour: number, endHour: number]>> = [
  [[9, 13]],
  [[14, 18]],
  [[16, 21]],
  [[9, 13], [16, 20]],
  [[8, 14]],
  [[10, 13], [17, 21]],
]
const SLOT_MINUTES = [15, 20, 20, 30]

interface Profile {
  key: string
  workDays: number[]
  sessions: Array<[number, number]>
  slotMinutes: number
  takenShare: number
}

const profiles = new Map<string, Profile>()

function profileFor(doctorHisId: string, clinicCode: string): Profile {
  const key = `${doctorHisId}|${clinicCode}`
  let profile = profiles.get(key)
  if (!profile) {
    const workDays = [0, 1, 2, 3, 4, 5, 6].filter((day) => unit(`${key}|weekday${day}`) < 0.7)
    profile = {
      key,
      workDays: workDays.length >= 2 ? workDays : [1, 3, 5],
      sessions: SESSION_PATTERNS[Math.floor(unit(`${key}|sessions`) * SESSION_PATTERNS.length)],
      slotMinutes: SLOT_MINUTES[Math.floor(unit(`${key}|length`) * SLOT_MINUTES.length)],
      takenShare: 0.2 + unit(`${key}|taken`) * 0.4,
    }
    profiles.set(key, profile)
  }
  return profile
}

/** The UAE has no daylight saving time, so Dubai is always UTC+4. */
function dubaiTime(date: string, minutesAfterMidnight: number): string {
  const hours = String(Math.floor(minutesAfterMidnight / 60)).padStart(2, '0')
  const minutes = String(minutesAfterMidnight % 60).padStart(2, '0')
  return new Date(`${date}T${hours}:${minutes}:00+04:00`).toISOString().replace('.000Z', 'Z')
}

const utcClock = (iso: string) => {
  const value = new Date(iso)
  return `${value.getUTCHours()}:${String(value.getUTCMinutes()).padStart(2, '0')}`
}

const isOpen = (slot: MedcareSlot, now: number) =>
  slot.statusText === 'Available' && Date.parse(slot.startTime) > now

function dayResponse(date: string, openSlots: number): MedcareDayAvailability {
  return {
    date,
    availableOnlineSlots: false,
    availableOfflineSlots: openSlots > 0,
    availableWalkInSlots: false,
    numberOfOnlineSlots: 0,
    numberOfOfflineSlots: openSlots,
    numberOfWalkInSlots: 0,
    slotTypeAvailabilityOrder: openSlots > 0 ? ['offline'] : [],
  }
}

/** A day with no free slots, in Medcare's shape. */
export const closedDay = (date: string) => dayResponse(date, 0)

export function createSchedule() {
  const taken = new Set<string>()
  const issued = new Map<string, MedcareSlot>()

  function slotsForDay(doctorHisId: string, clinicCode: string, date: string): MedcareSlot[] {
    const profile = profileFor(doctorHisId, clinicCode)
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay()
    const dayOff = unit(`${profile.key}|off|${date}`) < 0.1
    if (!profile.workDays.includes(weekday) || dayOff) return []

    const slots: MedcareSlot[] = []
    for (const [startHour, endHour] of profile.sessions) {
      for (let minute = startHour * 60; minute + profile.slotMinutes <= endHour * 60; minute += profile.slotMinutes) {
        const startTime = dubaiTime(date, minute)
        const endTime = dubaiTime(date, minute + profile.slotMinutes)
        const slotId = String(10_000_000 + (hash(`${profile.key}|${startTime}`) % 89_999_999))
        const isTaken = taken.has(slotId) || unit(`${slotId}|taken`) < profile.takenShare
        slots.push({
          slotId,
          startTime,
          endTime,
          facilityRegistrationNumber: clinicCode,
          appointmentMode: ['offline'],
          statusText: isTaken ? 'Booked' : 'Available',
          doctorHisId,
          slotTime: `${utcClock(startTime)} - ${utcClock(endTime)}`,
          isWalkIn: false,
        })
      }
    }
    return slots
  }

  return {
    slotsForDay,

    dayAvailability(doctorHisId: string, clinicCode: string, date: string, now: number): MedcareDayAvailability {
      return dayResponse(date, slotsForDay(doctorHisId, clinicCode, date).filter((slot) => isOpen(slot, now)).length)
    },

    nextOpenSlot(doctorHisId: string, clinicCode: string, now: number, horizonDays = 30): MedcareSlotRef | null {
      const today = todayInClinic(now)
      for (let offset = 0; offset < horizonDays; offset++) {
        const slot = slotsForDay(doctorHisId, clinicCode, addDays(today, offset)).find((s) => isOpen(s, now))
        if (slot) {
          return { appointmentMode: ['offline'], startTime: slot.startTime, endTime: slot.endTime, slotId: slot.slotId }
        }
      }
      return null
    },

    /** Remember slots sent to the browser, so a booking can be checked against them. */
    remember(slots: MedcareSlot[]) {
      for (const slot of slots) issued.set(slot.slotId, slot)
    },

    /** "unknown" means the slot came from somewhere else (live mode); it is accepted. */
    book(slotId: string, now: number): { result: 'booked' | 'taken' | 'unknown'; slot?: MedcareSlot } {
      const slot = issued.get(slotId)
      if (taken.has(slotId) || (slot && !isOpen(slot, now))) return { result: 'taken', slot }
      taken.add(slotId)
      return { result: slot ? 'booked' : 'unknown', slot }
    },

    markTaken(slotId: string) {
      taken.add(slotId)
    },
  }
}

export const schedule = createSchedule()
