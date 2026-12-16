/**
 * The site's /api endpoint in live mode: Vercel runs it as a function (api/medcare.ts), and
 * the Vite dev server runs it as middleware (vite.config.ts).
 *
 *   browser ──/api/...──> this gateway ──Apify token──> relay in Apify (UAE IP) ──> api.medcare.ae
 *
 * - Reads (doctor search, open days, time slots) go to the relay and come back as Medcare's
 *   own JSON. Short caches keep it fast and keep the Apify credit low.
 * - The relay keeps Medcare's guest session, so the guest-token call is answered here.
 * - Bookings are simulated here: a real booking needs the patient's SMS sign-in on Medcare
 *   and would reserve a real slot. Nothing that changes data ever reaches Medcare.
 * - Everything else gets a 404.
 */

export interface GatewayConfig {
  /** The relay's standby URL, e.g. https://<user>--medcare-relay.apify.actor */
  relayUrl: string
  /** Apify API token. Stays on the server; a token scoped to the relay Actor is best. */
  apifyToken: string
}

export function gatewayConfigFromEnv(env: Record<string, string | undefined>): GatewayConfig | null {
  const relayUrl = env.MEDCARE_RELAY_URL?.trim().replace(/\/+$/, '')
  const apifyToken = env.APIFY_TOKEN?.trim()
  return relayUrl && apifyToken ? { relayUrl, apifyToken } : null
}

interface CachePolicy {
  /** Seconds a response is served without asking Medcare again. */
  fresh: number
  /** Extra seconds the CDN may serve the old copy while it fetches a new one. */
  stale: number
}

/** The only Medcare reads, and how long each may be cached. */
const READS: Record<string, CachePolicy> = {
  '/search-service/api/search': { fresh: 600, stale: 3600 }, // doctor directory: 10 minutes
  '/search-service/api/slot/availibility': { fresh: 60, stale: 0 }, // open days: 1 minute
  '/search-service/api/slot': { fresh: 20, stale: 0 }, // time slots: 20 seconds
}

const GUEST_TOKEN_PATH = '/auth/realms/medcare-patient/v1/guestToken'
const BOOKING_PATH = /^\/booking-service\/api\/en\/appointments\/doctor\/[^/]+\/facility\/[^/]+\/slot\/[^/]+\/book$/
const WARM_UP_PATH = '/live/warm'
const MAX_QUERY_LENGTH = 1000
const RELAY_TIMEOUT_MS = 55_000

type Fetch = typeof fetch

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  })
}

const failure = (status: number, code: string, message: string) =>
  json(status, { success: false, errors: [{ code, message }] })

const liveUnavailable = () =>
  failure(503, 'LIVE_UNAVAILABLE', 'Live Medcare data is unavailable right now. Please try again.')

/**
 * The Medcare path and the raw query string. Vercel rewrites /api/<path> to
 * /api/medcare?path=<path>; the dev server passes /api/<path> as it is. The query is kept
 * byte for byte, because Medcare's `q` parameter uses its own `key:value` syntax.
 */
export function medcareTarget(url: URL): { path: string; query: string } {
  const params = url.search.replace(/^\?/, '').split('&').filter(Boolean)
  const rewritten = params.find((param) => param.startsWith('path='))
  const rest = params.filter((param) => !param.startsWith('path='))
  const path = rewritten
    ? `/${decodeURIComponent(rewritten.slice('path='.length)).replace(/^\/+/, '')}`
    : url.pathname.replace(/^\/api(?=\/)/, '')
  return { path, query: rest.length ? `?${rest.join('&')}` : '' }
}

/** A simulated booking reference in Medcare's style. */
function bookingReference(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  return `MC-${Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('')}`
}

/** Last answers per URL, for when the CDN in front is missed. Small and short-lived. */
const memoryCache = new Map<string, { expiresAt: number; body: string }>()
const MEMORY_CACHE_ENTRIES = 300

function remember(key: string, body: string, seconds: number) {
  if (memoryCache.size >= MEMORY_CACHE_ENTRIES) {
    const oldest = memoryCache.keys().next().value
    if (oldest !== undefined) memoryCache.delete(oldest)
  }
  memoryCache.set(key, { expiresAt: Date.now() + seconds * 1000, body })
}

/** Forget cached answers. Used by tests. */
export function clearGatewayCache() {
  memoryCache.clear()
}

function readResponse(body: string, policy: CachePolicy, source: 'relay' | 'memory'): Response {
  const cdn = `public, max-age=${policy.fresh}${policy.stale ? `, stale-while-revalidate=${policy.stale}` : ''}`
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      // Browsers always ask again; Vercel's CDN keeps a copy for `fresh` seconds.
      'cache-control': 'public, max-age=0, must-revalidate',
      'cdn-cache-control': cdn,
      'x-clinica-source': `medcare-live (${source})`,
    },
  })
}

export async function handleApiRequest(
  request: Request,
  config: GatewayConfig | null,
  fetchImpl: Fetch = fetch,
): Promise<Response> {
  const url = new URL(request.url)
  const { path, query } = medcareTarget(url)

  if (request.method === 'POST' && path === GUEST_TOKEN_PATH) {
    // The relay holds the real Medcare session; the browser only needs a placeholder.
    return json(200, {
      success: true,
      body: { success: true, guestToken: 'held-by-relay', expiresIn: 86_000, tokenType: 'Bearer' },
      errors: [],
    })
  }

  if (request.method === 'POST' && BOOKING_PATH.test(path)) {
    return json(
      200,
      { success: true, body: { bookingId: bookingReference(), status: 'SIMULATED' }, errors: [] },
      { 'x-clinica-booking': 'simulated' },
    )
  }

  if (request.method === 'GET' && path === WARM_UP_PATH) {
    // Starts the relay while the visitor looks at the list, so the first day loads quickly.
    if (!config) return liveUnavailable()
    try {
      const relay = await fetchImpl(`${config.relayUrl}/`, {
        headers: { authorization: `Bearer ${config.apifyToken}` },
        signal: AbortSignal.timeout(RELAY_TIMEOUT_MS),
      })
      if (relay.ok) return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } })
      console.warn(`[gateway] relay warm-up answered ${relay.status}`)
      return liveUnavailable()
    } catch {
      return liveUnavailable()
    }
  }

  const policy = READS[path]
  if (request.method !== 'GET' || !policy) {
    return failure(404, 'NOT_FOUND', 'This endpoint is not available.')
  }
  if (query.length > MAX_QUERY_LENGTH) return failure(414, 'QUERY_TOO_LONG', 'Query is too long.')
  if (!config) return liveUnavailable()

  const key = path + query
  const cached = memoryCache.get(key)
  if (cached && cached.expiresAt > Date.now()) return readResponse(cached.body, policy, 'memory')

  let relay: Response
  try {
    relay = await fetchImpl(`${config.relayUrl}${key}`, {
      headers: { authorization: `Bearer ${config.apifyToken}`, accept: 'application/json' },
      signal: AbortSignal.timeout(RELAY_TIMEOUT_MS),
    })
  } catch (error) {
    console.warn(`[gateway] relay unreachable for ${path}: ${error instanceof Error ? error.name : 'error'}`)
    return liveUnavailable()
  }

  if (relay.status === 400) {
    // Medcare rejected the query itself; pass its message on.
    return new Response(await relay.text(), {
      status: 400,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    })
  }
  // Anything else that isn't a 200 means the relay, Apify or Medcare is down, or the Apify
  // credit has run out. The app shows its error state with a retry.
  if (!relay.ok) {
    // Status only, for the logs: 401/403 = token, 402 = Apify credit, 502 = Medcare.
    console.warn(`[gateway] relay answered ${relay.status} for ${path}`)
    return liveUnavailable()
  }

  const body = await relay.text()
  remember(key, body, policy.fresh)
  return readResponse(body, policy, 'relay')
}
