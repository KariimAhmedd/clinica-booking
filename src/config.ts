export type ApiMode = 'mock' | 'live'

const baseUrl = import.meta.env.VITE_API_BASE_URL?.trim() || '/api'

export const config = {
  /** Every API request starts with this. Change it in .env.local to point at another environment. */
  apiBaseUrl: baseUrl.replace(/\/+$/, ''),
  /** `mock` answers from Mock Service Worker; `live` reads Medcare through the /api gateway. See .env.example. */
  apiMode: (import.meta.env.VITE_API_MODE === 'live' ? 'live' : 'mock') as ApiMode,
} as const
