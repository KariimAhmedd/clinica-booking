/**
 * Paths of the Medcare endpoints, relative to config.apiBaseUrl.
 * docs/API.md describes each one with a real request and response.
 */

/** Default map position the official site sends with every search. */
const DUBAI = { lat: '25.2597889', lon: '55.2912179' }

export const paths = {
  guestToken: '/auth/realms/medcare-patient/v1/guestToken',
  search: '/search-service/api/search',
  // "availibility" is spelled this way in the real API.
  availability: '/search-service/api/slot/availibility',
  slots: '/search-service/api/slot',
  book: '/booking-service/api/en/appointments/doctor/:doctorId/facility/:clinicId/slot/:slotId/book',
} as const

export const endpoints = {
  guestToken: () => paths.guestToken,

  searchDoctors: (page: number, pageSize: number) => {
    const params = new URLSearchParams({
      q: '',
      ...DUBAI,
      page: String(page),
      pageSize: String(pageSize),
      // A stable order, so pages never overlap or skip doctors.
      sort: 'name-asc',
      includeDoctors: 'true',
      includeFacets: 'false',
      includeSpeciality: 'false',
      includeFacility: 'false',
    })
    return `${paths.search}?${params}`
  },

  /** `q` uses Medcare's own key:value syntax, e.g. doctorHisId:x:startTime:2027-01-15$,2027-02-13 */
  availability: (doctorHisId: string, from: string, to: string) =>
    `${paths.availability}?q=doctorHisId:${encodeURIComponent(doctorHisId)}:startTime:${from}$,${to}`,

  slots: (doctorHisId: string, date: string, clinicCode: string) =>
    `${paths.slots}?q=doctorHisId:${encodeURIComponent(doctorHisId)}:startTime:${date}$,${date}` +
    `:appointmentMode:offline:facilityRegistrationNumber:${encodeURIComponent(clinicCode)}`,

  book: (doctorId: string, clinicId: string, slotId: string) =>
    paths.book
      .replace(':doctorId', encodeURIComponent(doctorId))
      .replace(':clinicId', encodeURIComponent(clinicId))
      .replace(':slotId', encodeURIComponent(slotId)),
}

/** Parses Medcare's `q` parameter ("key:value:key:value") into an object. */
export function parseMedcareQuery(q: string): Record<string, string> {
  const parts = q.split(':')
  const result: Record<string, string> = {}
  for (let i = 0; i + 1 < parts.length; i += 2) {
    result[parts[i]] = decodeURIComponent(parts[i + 1])
  }
  return result
}
