// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearGatewayCache, handleApiRequest, medcareTarget, type GatewayConfig } from './medcareGateway.ts'

const config: GatewayConfig = { relayUrl: 'https://relay.example', apifyToken: 'test-token' }
const AVAILABILITY = '/search-service/api/slot/availibility?q=doctorHisId:aashim.kukreja:startTime:2027-01-14$,2027-02-12'

/** A relay stand-in that records what it was asked. */
function fakeRelay(response: () => Response | Promise<Response> = () => Response.json({ ok: true })) {
  return vi.fn<typeof fetch>(async () => response())
}

interface GatewayJson {
  body: Record<string, string>
  errors: Array<{ code: string }>
}
const readJson = (response: Response) => response.json() as Promise<GatewayJson>

const call = (relay: typeof fetch, path: string, method = 'GET', gateway: GatewayConfig | null = config) =>
  handleApiRequest(new Request(`http://localhost${path}`, { method }), gateway, relay)

afterEach(() => clearGatewayCache())

describe('medcareTarget', () => {
  it('reads the dev-server form and the Vercel rewrite form, keeping the query as it was', () => {
    expect(medcareTarget(new URL(`http://x/api${AVAILABILITY}`))).toEqual({
      path: '/search-service/api/slot/availibility',
      query: '?q=doctorHisId:aashim.kukreja:startTime:2027-01-14$,2027-02-12',
    })
    expect(
      medcareTarget(new URL('http://x/api/medcare?path=search-service%2Fapi%2Fslot&q=doctorHisId:a:startTime:2027-01-14$,2027-01-14')),
    ).toEqual({ path: '/search-service/api/slot', query: '?q=doctorHisId:a:startTime:2027-01-14$,2027-01-14' })
  })
})

describe('handleApiRequest', () => {
  it('forwards the three reads to the relay with the Apify token, and caches them briefly', async () => {
    const relay = fakeRelay(() => Response.json({ facility: [] }))

    const first = await call(relay, `/api${AVAILABILITY}`)
    expect(first.status).toBe(200)
    expect(await first.json()).toEqual({ facility: [] })
    expect(first.headers.get('cdn-cache-control')).toBe('public, max-age=60')
    expect(relay).toHaveBeenCalledWith(`https://relay.example${AVAILABILITY}`, expect.anything())
    expect(new Headers(relay.mock.calls[0][1]?.headers).get('authorization')).toBe('Bearer test-token')

    const second = await call(relay, `/api${AVAILABILITY}`)
    expect(second.headers.get('x-clinica-source')).toBe('medcare-live (memory)')
    expect(relay).toHaveBeenCalledTimes(1)
  })

  it('answers the guest token itself, because the relay holds the Medcare session', async () => {
    const relay = fakeRelay()
    const response = await call(relay, '/api/auth/realms/medcare-patient/v1/guestToken', 'POST')
    expect((await readJson(response)).body.guestToken).toBe('held-by-relay')
    expect(relay).not.toHaveBeenCalled()
  })

  it('simulates bookings and never sends them to Medcare', async () => {
    const relay = fakeRelay()
    const response = await call(relay, '/api/booking-service/api/en/appointments/doctor/286/facility/26/slot/19039332/book', 'POST')
    expect(response.headers.get('x-clinica-booking')).toBe('simulated')
    expect((await readJson(response)).body.bookingId).toMatch(/^MC-[A-Z0-9]{6}$/)
    expect(relay).not.toHaveBeenCalled()
  })

  it('refuses every other path and method', async () => {
    const relay = fakeRelay()
    for (const [path, method] of [
      ['/api/identity-service/api/otp/send', 'POST'],
      ['/api/booking-service/api/en/appointments/user', 'GET'],
      ['/api/search-service/api/doctor/detail/286', 'GET'],
      ['/api/search-service/api/search', 'POST'],
      ['/api/medcare?path=..%2F..%2Fadmin', 'GET'],
    ]) {
      expect((await call(relay, path, method)).status, `${method} ${path}`).toBe(404)
    }
    expect(relay).not.toHaveBeenCalled()
  })

  it('says live data is unavailable when the relay is missing, down or out of credit', async () => {
    const unavailable = async (response: Response) => {
      expect(response.status).toBe(503)
      expect((await readJson(response)).errors[0].code).toBe('LIVE_UNAVAILABLE')
    }
    await unavailable(await call(fakeRelay(), `/api${AVAILABILITY}`, 'GET', null))
    await unavailable(await call(fakeRelay(() => new Response('', { status: 402 })), `/api${AVAILABILITY}`))
    await unavailable(await call(fakeRelay(() => new Response('', { status: 502 })), `/api${AVAILABILITY}`))
    await unavailable(
      await call(
        fakeRelay(() => Promise.reject(new TypeError('fetch failed'))),
        `/api${AVAILABILITY}`,
      ),
    )
  })

  it('wakes the relay on /live/warm', async () => {
    const relay = fakeRelay()
    expect((await call(relay, '/api/live/warm')).status).toBe(204)
    expect(relay).toHaveBeenCalledWith('https://relay.example/', expect.anything())
  })
})
