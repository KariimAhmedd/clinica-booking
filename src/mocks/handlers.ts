import { http, HttpResponse } from 'msw'
import { apiUrl } from '../api/client'
import { parseMedcareQuery, paths } from '../api/endpoints'
import type {
  MedcareAvailabilityResponse,
  MedcareDoctor,
  MedcareGuestTokenResponse,
  MedcareSearchResponse,
  MedcareSlotsResponse,
} from '../api/medcare.types'
import { addDays } from '../lib/clinicTime'
import { bookingHandlers } from './bookingHandlers'
import doctorsSnapshot from './fixtures/doctors.json'
import { isScenario, latency, scenarioOnce } from './scenarios'
import { closedDay, schedule } from './schedule'

/**
 * Mock Medcare API for demo mode. Doctors are a snapshot of the real directory
 * (captured 2026-12-16, bios removed). Schedules come from ./schedule.ts.
 */

const doctors = (doctorsSnapshot as unknown as MedcareDoctor[])
  .slice()
  .sort((a, b) => (a.displayName ?? a.name).localeCompare(b.displayName ?? b.name))

/** doctorHisId -> clinic codes. Availability answers for every clinic of a doctor, like the real API. */
const clinicCodesByDoctor = new Map<string, string[]>()
for (const doctor of doctors) {
  for (const clinic of doctor.facilityDetails ?? []) {
    const codes = clinicCodesByDoctor.get(clinic.doctorHisId) ?? []
    if (!codes.includes(clinic.facilityRegistrationNumber)) codes.push(clinic.facilityRegistrationNumber)
    clinicCodesByDoctor.set(clinic.doctorHisId, codes)
  }
}

function withNextSlots(doctor: MedcareDoctor, now: number): MedcareDoctor {
  return {
    ...doctor,
    facilityDetails: (doctor.facilityDetails ?? []).map((clinic) => ({
      ...clinic,
      offlineSlot: isScenario('no-availability')
        ? null
        : schedule.nextOpenSlot(clinic.doctorHisId, clinic.facilityRegistrationNumber, now),
    })),
  }
}

function datesBetween(from: string, to: string, limit = 120): string[] {
  const dates: string[] = []
  for (let date = from; date <= to && dates.length < limit; date = addDays(date, 1)) dates.push(date)
  return dates
}

const badRequest = (message: string) => HttpResponse.json({ errors: [{ message }] }, { status: 400 })

export const handlers = [
  http.post(apiUrl(paths.guestToken), async () => {
    await latency(60, 120)
    return HttpResponse.json<MedcareGuestTokenResponse>({
      success: true,
      body: { success: true, guestToken: 'mock-guest-token', expiresIn: 86000, tokenType: 'Bearer' },
      errors: [],
    })
  }),

  http.get(apiUrl(paths.search), async ({ request }) => {
    await latency(400, 900)
    if (scenarioOnce('doctors-error')) {
      return HttpResponse.json({ errors: [{ message: 'Search service unavailable' }] }, { status: 503 })
    }
    const url = new URL(request.url)
    const page = Math.max(1, Number(url.searchParams.get('page')) || 1)
    const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get('pageSize')) || 12))
    const now = Date.now()
    const data = doctors.slice((page - 1) * pageSize, page * pageSize).map((doctor) => withNextSlots(doctor, now))

    return HttpResponse.json<MedcareSearchResponse>({
      doctors: { data, resultSize: data.length, totalItems: doctors.length },
      page,
      pageSize,
    })
  }),

  http.get(apiUrl(paths.availability), async ({ request }) => {
    await latency()
    const query = parseMedcareQuery(new URL(request.url).searchParams.get('q') ?? '')
    const [from, to] = (query.startTime ?? '').split('$,')
    if (!query.doctorHisId || !from || !to) return badRequest('q needs doctorHisId and startTime')

    const now = Date.now()
    const dates = datesBetween(from, to)
    const facility = (clinicCodesByDoctor.get(query.doctorHisId) ?? []).map((code) => ({
      facilityRegistrationNumber: code,
      slotAvailability: dates.map((date) =>
        isScenario('no-availability') ? closedDay(date) : schedule.dayAvailability(query.doctorHisId, code, date, now),
      ),
    }))

    return HttpResponse.json<MedcareAvailabilityResponse>({
      facility,
      anySlotAvailable: facility.some((f) => f.slotAvailability.some((d) => d.availableOfflineSlots)),
      allowedNumberOfDays: 30,
      slotNotAvailableMessage: 'Doctor is not available',
    })
  }),

  http.get(apiUrl(paths.slots), async ({ request }) => {
    await latency()
    const query = parseMedcareQuery(new URL(request.url).searchParams.get('q') ?? '')
    const date = (query.startTime ?? '').split('$,')[0]
    if (!query.doctorHisId || !date || !query.facilityRegistrationNumber) {
      return badRequest('q needs doctorHisId, startTime and facilityRegistrationNumber')
    }
    const data = schedule.slotsForDay(query.doctorHisId, query.facilityRegistrationNumber, date)
    schedule.remember(data)
    return HttpResponse.json<MedcareSlotsResponse>({ data })
  }),

  ...bookingHandlers,
]
