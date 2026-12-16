import { config } from '../config'
import { paths } from './endpoints'
import { ApiError, isAbortError } from './errors'
import type { MedcareGuestTokenResponse } from './medcare.types'

/** Absolute URL for an API path. Absolute so it also works in tests (Node's fetch needs one). */
export function apiUrl(path: string): string {
  const origin = globalThis.location?.origin ?? 'http://localhost'
  return new URL(`${config.apiBaseUrl}${path}`, origin).toString()
}

/** Headers the official Medcare site sends with every call. */
const CLIENT_HEADERS = {
  accept: 'application/json',
  'client-id': 'web',
  source: 'MEDCARE',
  platform: 'web',
}

const deviceId = globalThis.crypto?.randomUUID?.() ?? `web-${Date.now()}`

/**
 * In live mode the server-side relay holds Medcare's session, so the browser sends no token.
 * (Requests carrying an Authorization header would also skip the CDN cache.)
 */
const SESSION_HELD_BY_SERVER = config.apiMode === 'live'

let token: { value: string; expiresAt: number } | null = null
let tokenRequest: Promise<string> | null = null

/**
 * Live mode: wakes the server that reads Medcare (it sleeps when nobody uses the site), so
 * days and times are quick by the time someone opens a booking. Fire and forget.
 */
export function warmUpLiveData() {
  fetch(apiUrl('/live/warm')).catch(() => {
    // The doctor list request reports any real problem.
  })
}

/** Forget the cached guest token. Used by tests. */
export function resetApiSession() {
  token = null
  tokenRequest = null
}

async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(apiUrl(path), init)
  } catch (error) {
    if (isAbortError(error)) throw error
    throw new ApiError('Network request failed', 'network')
  }
}

async function readJson<T>(response: Response): Promise<T> {
  try {
    return (await response.json()) as T
  } catch {
    throw new ApiError('Response was not valid JSON', 'invalid-response', response.status)
  }
}

async function requestGuestToken(): Promise<string> {
  const response = await send(paths.guestToken, {
    method: 'POST',
    headers: { 'client-id': 'web', deviceid: deviceId },
  })
  if (!response.ok) throw new ApiError('Could not start a session', 'http', response.status)

  const json = await readJson<MedcareGuestTokenResponse>(response)
  const value = json.body?.guestToken
  if (!value) throw new ApiError('Session response had no token', 'invalid-response', response.status)

  // Renew a minute early so a request never goes out with an expired token.
  const lifetimeSeconds = Math.max(60, (json.body?.expiresIn ?? 3600) - 60)
  token = { value, expiresAt: Date.now() + lifetimeSeconds * 1000 }
  return value
}

/** Every Medcare call needs a guest token. Concurrent callers share one request. */
function guestToken(): Promise<string> {
  if (token && token.expiresAt > Date.now()) return Promise.resolve(token.value)
  tokenRequest ??= requestGuestToken().finally(() => {
    tokenRequest = null
  })
  return tokenRequest
}

async function toApiError(response: Response): Promise<ApiError> {
  let message = `Request failed with status ${response.status}`
  let code: string | undefined
  try {
    const body = (await response.json()) as { errors?: Array<{ message?: string; code?: string }> }
    message = body.errors?.[0]?.message ?? message
    code = body.errors?.[0]?.code
  } catch {
    // The body was not JSON. Keep the status message.
  }
  const kind = response.status === 409 ? 'slot-unavailable' : 'http'
  return new ApiError(message, kind, response.status, code)
}

interface RequestOptions {
  method?: 'GET' | 'POST'
  body?: unknown
  signal?: AbortSignal
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal } = options

  const attempt = async () =>
    send(path, {
      method,
      signal,
      headers: {
        ...CLIENT_HEADERS,
        ...(SESSION_HELD_BY_SERVER ? {} : { authorization: `guest-token ${await guestToken()}` }),
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })

  let response = await attempt()
  if (response.status === 401) {
    // The token expired on the server before our timer said so. Get a new one, once.
    token = null
    response = await attempt()
  }
  if (!response.ok) throw await toApiError(response)
  return readJson<T>(response)
}
