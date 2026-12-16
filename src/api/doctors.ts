import type { Doctor } from '../types'
import { apiRequest } from './client'
import { endpoints } from './endpoints'
import { toDoctor } from './mappers'
import type { MedcareSearchResponse } from './medcare.types'

const PAGE_SIZE = 100
const MAX_PAGES = 20

/**
 * The whole directory (about 650 doctors). Medcare's search ignores its text and
 * filter parameters (tested 2026-12-16), so the app loads every page once and
 * filters in the browser.
 */
export async function fetchDoctors(signal?: AbortSignal): Promise<Doctor[]> {
  const first = await apiRequest<MedcareSearchResponse>(endpoints.searchDoctors(1, PAGE_SIZE), { signal })
  const total = first.doctors?.totalItems ?? 0
  const pageCount = Math.min(MAX_PAGES, Math.ceil(total / PAGE_SIZE))

  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) =>
      apiRequest<MedcareSearchResponse>(endpoints.searchDoctors(index + 2, PAGE_SIZE), { signal }),
    ),
  )

  const byId = new Map<string, Doctor>()
  for (const page of [first, ...rest]) {
    for (const raw of page.doctors?.data ?? []) {
      if (!byId.has(raw.id)) byId.set(raw.id, toDoctor(raw))
    }
  }
  return [...byId.values()]
}
