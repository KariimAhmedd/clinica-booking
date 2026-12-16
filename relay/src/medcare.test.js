// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { isReadRequest, proxyFromEnv } from './medcare.js'

describe('relay', () => {
  it('reads only doctor search, open days and time slots', () => {
    expect(isReadRequest('GET', '/search-service/api/search')).toBe(true)
    expect(isReadRequest('GET', '/search-service/api/slot/availibility')).toBe(true)
    expect(isReadRequest('GET', '/search-service/api/slot')).toBe(true)

    expect(isReadRequest('POST', '/search-service/api/search')).toBe(false)
    expect(isReadRequest('POST', '/booking-service/api/en/appointments/doctor/1/facility/2/slot/3/book')).toBe(false)
    expect(isReadRequest('GET', '/auth/realms/medcare-patient/v1/guestToken')).toBe(false)
    expect(isReadRequest('GET', '/search-service/api/doctor/detail/286')).toBe(false)
  })

  it('uses a UAE residential IP from Apify Proxy, or goes direct outside Apify', () => {
    expect(proxyFromEnv({})).toBeNull()
    const proxy = proxyFromEnv({ APIFY_PROXY_PASSWORD: 'pw', APIFY_PROXY_HOSTNAME: '10.0.0.1', APIFY_PROXY_PORT: '8011' })
    expect(proxy).toMatchObject({ host: '10.0.0.1', port: 8011, password: 'pw' })
    expect(proxy.username('abc')).toBe('groups-RESIDENTIAL,country-AE,session-abc')
  })
})
