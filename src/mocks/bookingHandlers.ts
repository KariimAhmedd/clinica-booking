import { http, HttpResponse } from 'msw'
import { apiUrl } from '../api/client'
import { paths } from '../api/endpoints'
import type { MedcareBookingResponse } from '../api/medcare.types'
import { latency, scenarioOnce } from './scenarios'
import { schedule } from './schedule'

function bookingReference(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)]
  return `MC-${code}`
}

const slotTaken = () =>
  HttpResponse.json<MedcareBookingResponse>(
    { success: false, errors: [{ code: 'SLOT_UNAVAILABLE', message: 'This slot is no longer available.' }] },
    { status: 409 },
  )

/**
 * The booking endpoint in demo mode. (In live mode the server gateway simulates it, see
 * server/medcareGateway.ts: the real one books a real visit and needs an SMS sign-in.)
 */
export const bookingHandlers = [
  http.post(apiUrl(paths.book), async ({ params }) => {
    await latency(700, 1200)
    const slotId = String(params.slotId)

    if (scenarioOnce('booking-error')) {
      return HttpResponse.json<MedcareBookingResponse>(
        { success: false, errors: [{ message: 'Booking service unavailable' }] },
        { status: 503 },
      )
    }
    if (scenarioOnce('slot-taken')) {
      schedule.markTaken(slotId)
      return slotTaken()
    }

    const { result, slot } = schedule.book(slotId, Date.now())
    if (result === 'taken') return slotTaken()

    return HttpResponse.json<MedcareBookingResponse>({
      success: true,
      body: {
        bookingId: bookingReference(),
        status: 'CONFIRMED',
        startTime: slot?.startTime,
        endTime: slot?.endTime,
      },
      errors: [],
    })
  }),
]
