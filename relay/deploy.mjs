/**
 * Creates (or updates) the relay as a private Server Actor in your Apify account, builds it,
 * and prints its standby URL.
 *
 *   node relay/deploy.mjs
 *
 * Reads APIFY_TOKEN from the environment or from .env.local. The token is never printed.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ACTOR_NAME = 'medcare-relay'
const VERSION = '0.1'
const FILES = ['package.json', 'Dockerfile', '.actor/actor.json', 'src/main.js', 'src/medcare.js']

const relayDir = dirname(fileURLToPath(import.meta.url))

function readToken() {
  if (process.env.APIFY_TOKEN) return process.env.APIFY_TOKEN.trim()
  try {
    const line = readFileSync(join(relayDir, '..', '.env.local'), 'utf8')
      .split('\n')
      .find((l) => l.startsWith('APIFY_TOKEN='))
    if (line) return line.slice('APIFY_TOKEN='.length).trim()
  } catch {
    // No .env.local. Fall through to the error below.
  }
  throw new Error('Set APIFY_TOKEN (in the environment or in .env.local).')
}

const token = readToken()

async function apify(path, init = {}) {
  const response = await fetch(`https://api.apify.com/v2${path}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...init.headers },
  })
  const json = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(`Apify ${init.method ?? 'GET'} ${path}: ${response.status} ${json.error?.message ?? ''}`)
  return json.data
}

const settings = {
  name: ACTOR_NAME,
  title: 'Medcare relay (Clinica)',
  description: 'Read-only relay for Medcare doctor search, open days and time slots, from a UAE IP.',
  isPublic: false,
  versions: [
    {
      versionNumber: VERSION,
      sourceType: 'SOURCE_FILES',
      buildTag: 'latest',
      sourceFiles: FILES.map((name) => ({ name, format: 'TEXT', content: readFileSync(join(relayDir, name), 'utf8') })),
    },
  ],
  defaultRunOptions: { build: 'latest', memoryMbytes: 256, timeoutSecs: 3600 },
  actorStandby: {
    isEnabled: true,
    build: 'latest',
    memoryMbytes: 256,
    // One small run handles everything; it stops after 5 idle minutes to save credit.
    desiredRequestsPerActorRun: 20,
    maxRequestsPerActorRun: 50,
    idleTimeoutSecs: 300,
  },
}

const me = await apify('/users/me')
const existing = (await apify('/acts?my=1&limit=1000')).items.find((actor) => actor.name === ACTOR_NAME)
const actor = existing
  ? await apify(`/acts/${existing.id}`, { method: 'PUT', body: JSON.stringify(settings) })
  : await apify('/acts', { method: 'POST', body: JSON.stringify(settings) })
console.log(`${existing ? 'Updated' : 'Created'} Actor ${me.username}/${ACTOR_NAME}`)

let build = await apify(`/acts/${actor.id}/builds?version=${VERSION}&tag=latest&waitForFinish=60`, { method: 'POST' })
while (build.status === 'READY' || build.status === 'RUNNING') {
  await new Promise((resolve) => setTimeout(resolve, 3000))
  build = await apify(`/actor-builds/${build.id}`)
}
if (build.status !== 'SUCCEEDED') throw new Error(`Build ${build.status}. See the build log in Apify Console.`)
console.log(`Build ${build.buildNumber} succeeded`)

const standbyUrl = actor.standbyUrl ?? `https://${me.username}--${ACTOR_NAME}.apify.actor`
console.log(`Standby URL: ${standbyUrl}`)
console.log('Set MEDCARE_RELAY_URL to this URL wherever the site runs.')
