import { addDays, todayInClinic } from '../lib/clinicTime'
import type { AvailableDay, Clinic, TimeSlot } from '../types'
import { apiRequest } from './client'
import { endpoints } from './endpoints'
import { toAvailableDays, toTimeSlot } from './mappers'
import type { MedcareAvailabilityResponse, MedcareSlotsResponse } from './medcare.types'

/** Medcare allows booking 30 days ahead (`allowedNumberOfDays` in the availability response). */
export const BOOKING_WINDOW_DAYS = 30

/** Days in the next 30 with at least one free slot for this doctor at this clinic. */
export async function fetchAvailableDays(clinic: Clinic, signal?: AbortSignal): Promise<AvailableDay[]> {
  const today = todayInClinic()
  const lastDay = addDays(today, BOOKING_WINDOW_DAYS - 1)
  const response = await apiRequest<MedcareAvailabilityResponse>(
    endpoints.availability(clinic.doctorHisId, today, lastDay),
    { signal },
  )
  return toAvailableDays(response, clinic.code, today)
}

/** Every slot on one day, taken ones included so the UI can show them as unavailable. */
export async function fetchTimeSlots(clinic: Clinic, date: string, signal?: AbortSignal): Promise<TimeSlot[]> {
  const response = await apiRequest<MedcareSlotsResponse>(
    endpoints.slots(clinic.doctorHisId, date, clinic.code),
    { signal },
  )
  return (response.data ?? [])
    .map(toTimeSlot)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
}
