import type { BookingConfirmation, Doctor } from '../../types'

export type SubmitState =
  | { status: 'idle' }
  | { status: 'submitting' }
  | { status: 'failed'; error: unknown }
  | { status: 'confirmed'; confirmation: BookingConfirmation }

export interface BookingState {
  clinicId: string | null
  /** YYYY-MM-DD */
  date: string | null
  slotId: string | null
  submit: SubmitState
}

export type BookingAction =
  | { type: 'clinicSelected'; clinicId: string }
  | { type: 'daySelected'; date: string }
  | { type: 'slotSelected'; slotId: string }
  | { type: 'slotLost' }
  | { type: 'submitStarted' }
  | { type: 'submitFailed'; error: unknown }
  | { type: 'submitSucceeded'; confirmation: BookingConfirmation }

const IDLE: SubmitState = { status: 'idle' }

/**
 * The booking steps. Each choice clears the choices after it: a new clinic
 * clears the day and time, a new day clears the time.
 */
export function bookingReducer(state: BookingState, action: BookingAction): BookingState {
  switch (action.type) {
    case 'clinicSelected':
      if (action.clinicId === state.clinicId) return state
      return { clinicId: action.clinicId, date: null, slotId: null, submit: IDLE }
    case 'daySelected':
      if (action.date === state.date) return state
      return { ...state, date: action.date, slotId: null, submit: IDLE }
    case 'slotSelected':
      return { ...state, slotId: action.slotId, submit: IDLE }
    case 'slotLost':
      // Someone else took the slot; keep the error message on screen.
      return { ...state, slotId: null }
    case 'submitStarted':
      return { ...state, submit: { status: 'submitting' } }
    case 'submitFailed':
      return { ...state, submit: { status: 'failed', error: action.error } }
    case 'submitSucceeded':
      return { ...state, submit: { status: 'confirmed', confirmation: action.confirmation } }
  }
}

/**
 * Start at the clinic picked in the list filters, otherwise at the clinic
 * where the doctor is free soonest.
 */
export function initialBookingState({ doctor, preferredClinic }: { doctor: Doctor; preferredClinic?: string }): BookingState {
  const preferred = doctor.clinics.find((clinic) => clinic.name === preferredClinic)
  const soonest = [...doctor.clinics]
    .filter((clinic) => clinic.nextSlotAt)
    .sort((a, b) => Date.parse(a.nextSlotAt ?? '') - Date.parse(b.nextSlotAt ?? ''))[0]
  const clinic = preferred ?? soonest ?? doctor.clinics[0]
  return { clinicId: clinic?.id ?? null, date: null, slotId: null, submit: IDLE }
}
