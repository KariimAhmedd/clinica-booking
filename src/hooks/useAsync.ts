import { useCallback, useEffect, useState } from 'react'
import type { DependencyList } from 'react'
import { isAbortError } from '../api/errors'

export type AsyncState<T> =
  | { status: 'idle'; data: undefined; error: undefined }
  | { status: 'loading'; data: undefined; error: undefined }
  | { status: 'success'; data: T; error: undefined }
  | { status: 'error'; data: undefined; error: unknown }

export type AsyncResult<T> = AsyncState<T> & {
  /** Run the task again, e.g. from a Retry button. */
  reload: () => void
}

const IDLE = { status: 'idle', data: undefined, error: undefined } as const
const LOADING = { status: 'loading', data: undefined, error: undefined } as const

interface Settled<T> {
  /** The inputs this result was produced for. */
  inputs: readonly unknown[]
  state: AsyncState<T>
}

const sameInputs = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length && a.every((value, index) => Object.is(value, b[index]))

/**
 * Runs an async task when `deps` change and tracks its state.
 *
 * - Pass `null` as the task to stay idle (e.g. no day picked yet).
 * - When deps change or the component unmounts, the old request is aborted
 *   and its result ignored, so a slow answer can never overwrite a newer one.
 * - "Loading" is derived during render (the last result belongs to other
 *   inputs), so the effect never has to set state synchronously.
 */
export function useAsync<T>(
  task: ((signal: AbortSignal) => Promise<T>) | null,
  deps: DependencyList,
): AsyncResult<T> {
  const [attempt, setAttempt] = useState(0)
  const [settled, setSettled] = useState<Settled<T> | null>(null)
  const inputs = [...deps, attempt]

  let state: AsyncState<T> = LOADING
  if (!task) state = IDLE
  else if (settled && sameInputs(settled.inputs, inputs)) state = settled.state

  // `inputs` lists everything the task reads; the task function itself is new every render.
  useEffect(() => {
    if (!task) return
    const controller = new AbortController()
    task(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setSettled({ inputs, state: { status: 'success', data, error: undefined } })
      },
      (error: unknown) => {
        if (!controller.signal.aborted && !isAbortError(error)) {
          setSettled({ inputs, state: { status: 'error', data: undefined, error } })
        }
      },
    )
    return () => controller.abort()
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- the caller lists the deps, as with useEffect itself
  }, inputs)

  const reload = useCallback(() => setAttempt((count) => count + 1), [])
  return { ...state, reload }
}
