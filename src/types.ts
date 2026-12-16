/** The app's own data types. Components only use these, never the raw API shapes. */

export interface Clinic {
  id: string
  name: string
  area: string
  address: string
  /** Clinic code used by the availability and slot endpoints, e.g. "TM". */
  code: string
  /** The doctor's id in this clinic's hospital system. */
  doctorHisId: string
  /** ISO time of the doctor's next free slot here, if known. */
  nextSlotAt: string | null
}

export interface Doctor {
  id: string
  name: string
  /** e.g. "Specialist Dermatology" */
  title: string
  /** e.g. "Dermatology" */
  specialty: string
  photoUrl: string | null
  languages: string[]
  clinics: Clinic[]
  /** Earliest `nextSlotAt` across all clinics. */
  nextAvailableAt: string | null
}

export interface AvailableDay {
  /** YYYY-MM-DD in clinic time. */
  date: string
  slotCount: number
}

export interface TimeSlot {
  id: string
  /** ISO time in UTC. */
  startsAt: string
  endsAt: string
  /** False when the clinic reports it as taken. Past slots are handled by the UI. */
  isOpen: boolean
}

export interface BookingRequest {
  doctorId: string
  clinicId: string
  slotId: string
}

export interface BookingConfirmation {
  reference: string
  startsAt: string | null
}
