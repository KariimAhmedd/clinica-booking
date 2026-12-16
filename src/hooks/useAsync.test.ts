import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useAsync } from './useAsync'

/** A promise that the test resolves or rejects by hand. */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('useAsync', () => {
  it('stays idle without a task', () => {
    const { result } = renderHook(() => useAsync(null, []))
    expect(result.current.status).toBe('idle')
  })

  it('ignores a slow answer for old inputs and aborts its request', async () => {
    const requests = new Map<string, { answer: ReturnType<typeof deferred<string>>; signal: AbortSignal }>()
    const { result, rerender } = renderHook(({ id }) =>
      useAsync((signal) => {
        const answer = deferred<string>()
        requests.set(id, { answer, signal })
        return answer.promise
      }, [id]),
      { initialProps: { id: 'a' } },
    )
    expect(result.current.status).toBe('loading')

    rerender({ id: 'b' })
    expect(requests.get('a')!.signal.aborted).toBe(true)

    await act(async () => requests.get('b')!.answer.resolve('answer for b'))
    await act(async () => requests.get('a')!.answer.resolve('late answer for a'))

    expect(result.current).toMatchObject({ status: 'success', data: 'answer for b' })
  })

  it('reports errors, and reload() runs the task again', async () => {
    let calls = 0
    const { result } = renderHook(() =>
      useAsync(async () => {
        calls += 1
        if (calls === 1) throw new Error('offline')
        return 'ok'
      }, []),
    )

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toEqual(new Error('offline'))

    act(() => result.current.reload())
    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current).toMatchObject({ status: 'success', data: 'ok' }))
  })
})
