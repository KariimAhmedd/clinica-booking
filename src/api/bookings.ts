import type { BookingConfirmation, BookingRequest } from '../types'
import { apiRequest } from './client'
import { endpoints } from './endpoints'
import { ApiError } from './errors'
import type { MedcareBookingResponse } from './medcare.types'

/**
 * Books a slot. The URL comes from Medcare's own code; the method and response
 * body are assumptions (see docs/API.md), so in both modes this request is
 * answered by the mock API in src/mocks.
 */
export async function createBooking(request: BookingRequest, signal?: AbortSignal): Promise<BookingConfirmation> {
  const response = await apiRequest<MedcareBookingResponse>(
    endpoints.book(request.doctorId, request.clinicId, request.slotId),
    { method: 'POST', body: {}, signal },
  )
  if (!response.success || !response.body?.bookingId) {
    throw new ApiError(response.errors?.[0]?.message ?? 'Booking was not confirmed', 'invalid-response')
  }
  return {
    reference: response.body.bookingId,
    startsAt: response.body.startTime ?? null,
  }
}
