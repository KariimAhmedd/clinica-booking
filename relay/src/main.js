/**
 * Medcare relay: an HTTP server that runs as an Apify Server Actor (standby mode).
 *
 *   GET /                                       readiness probe and warm-up
 *   GET /search-service/api/search?...          the doctor directory
 *   GET /search-service/api/slot/availibility?  open days
 *   GET /search-service/api/slot?...            time slots
 *
 * Paths and query strings are Medcare's own, and responses are Medcare's JSON unchanged.
 * Everything else gets a 404. Apify checks the caller's API token before a request gets here.
 */
import http from 'node:http'
import { gzipSync } from 'node:zlib'
import { createMedcareClient, isReadRequest } from './medcare.js'

const port = Number(process.env.ACTOR_WEB_SERVER_PORT || process.env.PORT || 8080)
const MAX_QUERY_LENGTH = 1000

/**
 * Several Medcare clients, each with its own guest session and its own UAE IP. One home
 * connection is slow for the ~600 kB doctor-list pages (measured: parallel requests through
 * one IP took as long as sequential ones), so requests take turns across the pool.
 */
const POOL_SIZE = 4
const pool = Array.from({ length: POOL_SIZE }, () => createMedcareClient())
let turn = 0
const nextClient = () => pool[turn++ % POOL_SIZE]

function send(request, response, status, body) {
  const text = typeof body === 'string' ? body : JSON.stringify(body)
  const gzip = text.length > 1024 && /\bgzip\b/.test(request.headers['accept-encoding'] ?? '')
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...(gzip ? { 'content-encoding': 'gzip' } : {}),
  })
  response.end(gzip ? gzipSync(text) : text)
}

const failure = (message) => ({ success: false, errors: [{ message }] })

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', 'http://relay')

  if (url.pathname === '/') {
    send(request, response, 200, { ok: true, service: 'medcare-relay' })
    return
  }
  if (!isReadRequest(request.method, url.pathname)) {
    send(request, response, 404, failure('Not available through this relay'))
    return
  }
  if (url.search.length > MAX_QUERY_LENGTH) {
    send(request, response, 414, failure('Query is too long'))
    return
  }

  try {
    const upstream = await nextClient().get(url.pathname + url.search)
    if (upstream.status === 403 || upstream.status >= 500) {
      console.warn(`Medcare answered ${upstream.status} for ${url.pathname}`)
      send(request, response, 502, failure('Medcare is not answering right now'))
      return
    }
    send(request, response, upstream.status, upstream.body.toString('utf8'))
  } catch (error) {
    console.warn(`Medcare request failed for ${url.pathname}: ${error.message}`)
    send(request, response, 502, failure('Medcare is not answering right now'))
  }
})

server.listen(port, () => console.log(`Medcare relay listening on port ${port}`))

process.on('SIGTERM', () => {
  for (const client of pool) client.close()
  server.close(() => process.exit(0))
})
