/**
 * Response shapes of the Medcare API, as captured on 2026-12-16 (docs/api-samples).
 * Only the fields this app reads are listed. The rest of the app never sees these
 * types: src/api/mappers.ts turns them into the app's own types in src/types.ts.
 */

export interface MedcareGuestTokenResponse {
  success: boolean
  body?: {
    success: boolean
    guestToken: string
    /** Seconds. */
    expiresIn: number
    tokenType: string
  }
  errors: unknown[]
}

export interface MedcareSlotRef {
  appointmentMode: string[]
  startTime: string
  endTime: string
  slotId: string
}

export interface MedcareFacility {
  /** Used in the booking URL. */
  id: string
  name: string
  displayName?: string
  area?: string
  displayAddress?: string
  /** Short clinic code, e.g. "TM". Used to filter availability and slots. */
  facilityRegistrationNumber: string
  /** The doctor's id in the hospital system, e.g. "aashim.kukreja". */
  doctorHisId: string
  /** The doctor's next free in-person slot at this clinic. */
  offlineSlot?: MedcareSlotRef | null
}

export interface MedcareDoctor {
  id: string
  name: string
  displayName?: string
  gender?: string
  specialization?: string
  displaySpecialization?: string
  subtitle?: string
  displaySubtitle?: string
  profileImageWeb?: string | null
  displayLanguages?: string[]
  facilityDetails?: MedcareFacility[]
}

export interface MedcareSearchResponse {
  doctors?: {
    data: MedcareDoctor[]
    resultSize: number
    totalItems: number
  }
  page?: number
  pageSize?: number
}

export interface MedcareDayAvailability {
  /** YYYY-MM-DD */
  date: string
  availableOnlineSlots: boolean
  availableOfflineSlots: boolean
  availableWalkInSlots: boolean
  numberOfOnlineSlots: number
  numberOfOfflineSlots: number
  numberOfWalkInSlots: number
  slotTypeAvailabilityOrder: string[]
}

export interface MedcareAvailabilityResponse {
  facility: Array<{
    facilityRegistrationNumber: string
    slotAvailability: MedcareDayAvailability[]
  }>
  anySlotAvailable?: boolean
  allowedNumberOfDays?: number
  slotNotAvailableMessage?: string
}

export interface MedcareSlot {
  slotId: string
  /** UTC, e.g. "2026-12-22T06:40:00Z" (10:40 AM in Dubai). */
  startTime: string
  endTime: string
  facilityRegistrationNumber: string
  appointmentMode: string[]
  /** "Available" for free slots. */
  statusText: string
  doctorHisId: string
  /** Still in UTC, so not used for display. */
  slotTime: string
  isWalkIn: boolean
}

export interface MedcareSlotsResponse {
  data: MedcareSlot[]
}

/**
 * Assumed shape. The booking endpoint was read from Medcare's code but never
 * called, because it books a real appointment. The mock API answers with this.
 */
export interface MedcareBookingResponse {
  success: boolean
  body?: {
    bookingId: string
    status: string
    startTime?: string
    endTime?: string
  }
  errors?: Array<{ code?: string; message?: string }>
}
