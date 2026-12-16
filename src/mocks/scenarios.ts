import { delay } from 'msw'

/**
 * Demo scenarios for reviewers. Add one to the URL, e.g. /?scenario=booking-error
 *
 *   doctors-error    the first doctors request fails, then Retry works
 *   booking-error    the first booking attempt fails, then Try again works
 *   slot-taken       the first booking says the slot was just taken
 *   no-availability  no doctor has free days
 *   slow             every response takes about 3 seconds
 */
export type Scenario = 'doctors-error' | 'booking-error' | 'slot-taken' | 'no-availability' | 'slow'

const triggered = new Set<Scenario>()

export function isScenario(name: Scenario): boolean {
  return new URLSearchParams(globalThis.location?.search ?? '').get('scenario') === name
}

/** True the first time only, so the retry path can succeed. */
export function scenarioOnce(name: Scenario): boolean {
  if (!isScenario(name) || triggered.has(name)) return false
  triggered.add(name)
  return true
}

/** Realistic response times in the browser, none in tests. */
export async function latency(minMs = 250, maxMs = 650) {
  if (import.meta.env.MODE === 'test') return
  const slow = isScenario('slow') ? 2500 : 0
  await delay(slow + minMs + Math.random() * (maxMs - minMs))
}
