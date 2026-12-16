export type ApiErrorKind = 'network' | 'http' | 'slot-unavailable' | 'invalid-response'

export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status: number
  /** The server's own error code, if it sent one (e.g. LIVE_UNAVAILABLE from the gateway). */
  readonly code: string | undefined

  constructor(message: string, kind: ApiErrorKind, status = 0, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.code = code
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}

/** A sentence a patient can act on, for any error the API layer throws. */
export function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'LIVE_UNAVAILABLE') return 'Medcare’s live data isn’t reachable right now. Please try again in a moment.'
    switch (error.kind) {
      case 'network':
        return 'Check your internet connection and try again.'
      case 'slot-unavailable':
        return 'Someone booked this time a moment ago. Please choose another time.'
      case 'invalid-response':
        return 'The server sent an unexpected response. Please try again.'
      case 'http':
        return error.status >= 500
          ? 'The booking service is having trouble right now. Please try again.'
          : 'Something went wrong. Please try again.'
    }
  }
  return 'Something went wrong. Please try again.'
}
