import type { AvailableDay, Clinic, Doctor, TimeSlot } from '../types'
import type {
  MedcareAvailabilityResponse,
  MedcareDoctor,
  MedcareFacility,
  MedcareSlot,
} from './medcare.types'

const text = (value: string | null | undefined) => value?.replace(/\s+/g, ' ').trim() ?? ''

export function toClinic(raw: MedcareFacility): Clinic {
  return {
    id: raw.id,
    name: text(raw.displayName) || text(raw.name),
    area: text(raw.area),
    address: text(raw.displayAddress),
    code: raw.facilityRegistrationNumber,
    doctorHisId: raw.doctorHisId,
    nextSlotAt: raw.offlineSlot?.startTime ?? null,
  }
}

function earliest(times: Array<string | null>): string | null {
  let best: string | null = null
  for (const time of times) {
    if (time && (best === null || Date.parse(time) < Date.parse(best))) best = time
  }
  return best
}

/** "Consultant Oral & Maxillofacial Surgery" -> "Oral and Maxillofacial Surgery". */
export function specialtyFromTitle(title: string): string {
  return title
    .replace(/^((senior|junior|associate|professor|consultant|specialist|and)\s+)+/i, '')
    .replace(/\s*&\s*/g, ' and ')
    .trim()
}

export function toDoctor(raw: MedcareDoctor): Doctor {
  const clinics = (raw.facilityDetails ?? []).map(toClinic)
  const title = text(raw.displaySubtitle) || text(raw.subtitle)
  // A few records have no specialization; their title still says what they do.
  const specialty =
    text(raw.displaySpecialization) || text(raw.specialization) || specialtyFromTitle(title) || 'General practice'

  return {
    id: raw.id,
    name: text(raw.displayName) || text(raw.name),
    title: title || specialty,
    specialty,
    photoUrl: raw.profileImageWeb || null,
    languages: (raw.displayLanguages ?? []).map(text).filter(Boolean),
    clinics,
    nextAvailableAt: earliest(clinics.map((clinic) => clinic.nextSlotAt)),
  }
}

/** Days with at least one free in-person slot at one clinic, from `today` on. */
export function toAvailableDays(
  raw: MedcareAvailabilityResponse,
  clinicCode: string,
  today: string,
): AvailableDay[] {
  const block = raw.facility.find((entry) => entry.facilityRegistrationNumber === clinicCode)
  return (block?.slotAvailability ?? [])
    .filter((day) => day.availableOfflineSlots && day.numberOfOfflineSlots > 0 && day.date >= today)
    .map((day) => ({ date: day.date, slotCount: day.numberOfOfflineSlots }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

export function toTimeSlot(raw: MedcareSlot): TimeSlot {
  return {
    id: raw.slotId,
    startsAt: raw.startTime,
    endsAt: raw.endTime,
    isOpen: raw.statusText === 'Available',
  }
}
