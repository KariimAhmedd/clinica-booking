/**
 * Reads Medcare's public doctor directory and schedules.
 *
 * Medcare's API only answers UAE internet connections. Apify runs give their code a UAE
 * residential IP through Apify Proxy, so this file runs there. It can read three
 * endpoints and nothing else: no bookings, no sign-in, no patient data.
 */
import { randomUUID } from 'node:crypto'
import http from 'node:http'
import https from 'node:https'
import tls from 'node:tls'
import { gunzipSync } from 'node:zlib'

export const MEDCARE_ORIGIN = 'https://api.medcare.ae'

/** The only Medcare paths the relay reads. "availibility" is spelled this way in the real API. */
export const READ_PATHS = new Set([
  '/search-service/api/search',
  '/search-service/api/slot/availibility',
  '/search-service/api/slot',
])

const GUEST_TOKEN_PATH = '/auth/realms/medcare-patient/v1/guestToken'

/** What the official site (booking.medcare.ae) sends; the API checks the origin. */
const SITE_HEADERS = {
  accept: 'application/json',
  'accept-encoding': 'gzip',
  origin: 'https://booking.medcare.ae',
  referer: 'https://booking.medcare.ae/',
  'user-agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
}
const CLIENT_HEADERS = { 'client-id': 'web', source: 'MEDCARE', platform: 'web' }
const REQUEST_TIMEOUT_MS = 25_000

export function isReadRequest(method, pathname) {
  return method === 'GET' && READ_PATHS.has(pathname)
}

/**
 * Apify gives every run its proxy settings in environment variables. Outside Apify they are
 * missing and requests go straight to Medcare, which only works from a UAE connection.
 */
export function proxyFromEnv(env = process.env) {
  if (!env.APIFY_PROXY_PASSWORD) return null
  return {
    host: env.APIFY_PROXY_HOSTNAME || 'proxy.apify.com',
    port: Number(env.APIFY_PROXY_PORT || 8000),
    password: env.APIFY_PROXY_PASSWORD,
    // A residential IP in the United Arab Emirates.
    username: (session) => `groups-RESIDENTIAL,country-AE,session-${session}`,
  }
}

/**
 * An HTTPS agent that reaches Medcare through the proxy (an HTTP CONNECT tunnel) and keeps
 * connections open, so only the first request pays for the tunnel. One session name means
 * one UAE IP for as long as the agent lives.
 */
class ProxyTunnelAgent extends https.Agent {
  constructor(proxy) {
    super({ keepAlive: true, maxSockets: 8 })
    this.proxy = proxy
    this.session = `clinica_${randomUUID().slice(0, 8)}`
  }

  createConnection(options, callback) {
    const target = `${options.host}:${options.port || 443}`
    const credentials = Buffer.from(`${this.proxy.username(this.session)}:${this.proxy.password}`).toString('base64')
    let settled = false
    const done = (error, socket) => {
      if (settled) return
      settled = true
      callback(error, socket)
    }

    const connect = http.request({
      host: this.proxy.host,
      port: this.proxy.port,
      method: 'CONNECT',
      path: target,
      headers: { host: target, 'proxy-authorization': `Basic ${credentials}` },
      timeout: REQUEST_TIMEOUT_MS,
    })
    connect.once('connect', (response, socket) => {
      if (response.statusCode !== 200) {
        socket.destroy()
        done(new Error(`Proxy refused the tunnel (${response.statusCode})`))
        return
      }
      done(null, tls.connect({ socket, servername: options.servername || options.host }))
    })
    connect.once('timeout', () => connect.destroy(new Error('Proxy tunnel timed out')))
    connect.once('error', (error) => done(error))
    connect.end()
  }
}

function newAgent(proxy) {
  return proxy ? new ProxyTunnelAgent(proxy) : new https.Agent({ keepAlive: true })
}

/** Medcare client with its own guest session. `get` retries once on a new IP or a new token. */
export function createMedcareClient({ proxy = proxyFromEnv() } = {}) {
  let agent = newAgent(proxy)
  let token = null
  let tokenRequest = null
  const deviceId = `clinica-relay-${randomUUID().slice(0, 8)}`

  /** Drops the current tunnel; the next request gets a new UAE IP. */
  function changeIp() {
    agent.destroy()
    agent = newAgent(proxy)
  }

  function send(path, { method = 'GET', headers = {} } = {}) {
    return new Promise((resolve, reject) => {
      const request = https.request(
        `${MEDCARE_ORIGIN}${path}`,
        { method, agent, headers: { ...SITE_HEADERS, ...headers }, timeout: REQUEST_TIMEOUT_MS },
        (response) => {
          const chunks = []
          response.on('data', (chunk) => chunks.push(chunk))
          response.on('error', reject)
          response.on('end', () => {
            try {
              const raw = Buffer.concat(chunks)
              const body = response.headers['content-encoding'] === 'gzip' ? gunzipSync(raw) : raw
              resolve({ status: response.statusCode ?? 502, body })
            } catch (error) {
              reject(error)
            }
          })
        },
      )
      request.once('timeout', () => request.destroy(new Error('Medcare did not answer in time')))
      request.once('error', reject)
      request.end(method === 'POST' ? '' : undefined)
    })
  }

  async function requestGuestToken() {
    const response = await send(GUEST_TOKEN_PATH, {
      method: 'POST',
      headers: { 'client-id': 'web', deviceid: deviceId, 'content-length': '0' },
    })
    if (response.status !== 200) throw new Error(`Guest token request failed (${response.status})`)
    const json = JSON.parse(response.body.toString('utf8'))
    const value = json.body?.guestToken
    if (!value) throw new Error('Guest token response had no token')
    // Renew a minute early so a request never goes out with an expired token.
    const lifetimeSeconds = Math.max(60, (json.body.expiresIn ?? 3600) - 60)
    token = { value, expiresAt: Date.now() + lifetimeSeconds * 1000 }
    return value
  }

  function guestToken() {
    if (token && token.expiresAt > Date.now()) return Promise.resolve(token.value)
    tokenRequest ??= requestGuestToken().finally(() => {
      tokenRequest = null
    })
    return tokenRequest
  }

  /** GET a Medcare path (with its query string). Resolves to `{ status, body }`. */
  async function get(pathAndQuery) {
    for (let attempt = 1; ; attempt++) {
      const last = attempt === 2
      try {
        const response = await send(pathAndQuery, {
          headers: { ...CLIENT_HEADERS, authorization: `guest-token ${await guestToken()}` },
        })
        if (response.status === 401 && !last) {
          token = null
          continue
        }
        // 403 is the firewall turning this IP away. Another UAE IP usually works.
        if (response.status === 403 && !last) {
          changeIp()
          continue
        }
        return response
      } catch (error) {
        if (last) throw error
        changeIp()
      }
    }
  }

  return { get, close: () => agent.destroy() }
}
