import type { Doctor } from '../../types'

export type SortOrder = 'soonest' | 'name'

export interface DoctorFilterState {
  query: string
  specialty: string
  clinic: string
  sort: SortOrder
}

export const EMPTY_FILTERS: DoctorFilterState = { query: '', specialty: '', clinic: '', sort: 'soonest' }

export interface FilterOption {
  value: string
  count: number
}

/** Lowercase, without accents, so "Hélène" matches "helene". */
const normalize = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const sortableName = (name: string) => normalize(name).replace(/^(dr|prof)\.?\s+/, '')

const byName = (a: Doctor, b: Doctor) => sortableName(a.name).localeCompare(sortableName(b.name))

/** Earliest next opening first; doctors with no opening go last. */
const bySoonest = (a: Doctor, b: Doctor) => {
  if (a.nextAvailableAt === b.nextAvailableAt) return byName(a, b)
  if (!a.nextAvailableAt) return 1
  if (!b.nextAvailableAt) return -1
  return Date.parse(a.nextAvailableAt) - Date.parse(b.nextAvailableAt) || byName(a, b)
}

/** Every word of the query must appear in the doctor's name, specialty or title. */
export function filterDoctors(doctors: Doctor[], filters: DoctorFilterState): Doctor[] {
  const words = normalize(filters.query)
    .split(/\s+/)
    .filter((word) => word && word !== 'dr' && word !== 'dr.')

  return doctors
    .filter((doctor) => {
      if (filters.specialty && doctor.specialty !== filters.specialty) return false
      if (filters.clinic && !doctor.clinics.some((clinic) => clinic.name === filters.clinic)) return false
      if (words.length === 0) return true
      const searchable = normalize(`${doctor.name} ${doctor.specialty} ${doctor.title}`)
      return words.every((word) => searchable.includes(word))
    })
    .sort(filters.sort === 'name' ? byName : bySoonest)
}

function countBy(values: string[]): FilterOption[] {
  const counts = new Map<string, number>()
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
  return [...counts]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => a.value.localeCompare(b.value))
}

export function filterOptions(doctors: Doctor[]) {
  return {
    specialties: countBy(doctors.map((doctor) => doctor.specialty)),
    clinics: countBy(doctors.flatMap((doctor) => doctor.clinics.map((clinic) => clinic.name))),
  }
}

export function hasActiveFilters(filters: DoctorFilterState): boolean {
  return Boolean(filters.query.trim() || filters.specialty || filters.clinic)
}
