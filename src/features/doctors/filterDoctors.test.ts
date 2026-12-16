import { describe, expect, it } from 'vitest'
import type { Clinic, Doctor } from '../../types'
import { EMPTY_FILTERS, filterDoctors, filterOptions, hasActiveFilters } from './filterDoctors'

const clinic = (name: string): Clinic => ({
  id: name,
  name,
  area: '',
  address: '',
  code: name.slice(0, 2).toUpperCase(),
  doctorHisId: '1',
  nextSlotAt: null,
})

const doctor = (name: string, specialty: string, nextAvailableAt: string | null, clinics = ['Medcare Hospital Al Safa']): Doctor => ({
  id: name,
  name,
  title: `Specialist ${specialty}`,
  specialty,
  photoUrl: null,
  languages: ['English'],
  clinics: clinics.map(clinic),
  nextAvailableAt,
})

const doctors = [
  doctor('Dr. Zainab Rahman', 'Cardiology', '2027-01-15T06:00:00Z'),
  doctor('Dr. Hélène Martin', 'Dermatology', '2027-01-14T08:00:00Z', ['Medcare Medical Centre Jumeirah']),
  doctor('Dr. Ahmed Saleh', 'Cardiology', null, ['Medcare Hospital Al Safa', 'Medcare Medical Centre Jumeirah']),
  doctor('Dr. Ben Carter', 'Orthopaedics', '2027-01-14T08:00:00Z'),
]

const names = (list: Doctor[]) => list.map((d) => d.name)

describe('filterDoctors', () => {
  it('sorts by soonest opening, ties by name, doctors without openings last', () => {
    expect(names(filterDoctors(doctors, EMPTY_FILTERS))).toEqual([
      'Dr. Ben Carter',
      'Dr. Hélène Martin',
      'Dr. Zainab Rahman',
      'Dr. Ahmed Saleh',
    ])
  })

  it('sorts by name without the "Dr." prefix', () => {
    expect(names(filterDoctors(doctors, { ...EMPTY_FILTERS, sort: 'name' }))).toEqual([
      'Dr. Ahmed Saleh',
      'Dr. Ben Carter',
      'Dr. Hélène Martin',
      'Dr. Zainab Rahman',
    ])
  })

  it('matches every word of the query against name, specialty and title', () => {
    expect(names(filterDoctors(doctors, { ...EMPTY_FILTERS, query: 'cardio' }))).toEqual([
      'Dr. Zainab Rahman',
      'Dr. Ahmed Saleh',
    ])
    expect(names(filterDoctors(doctors, { ...EMPTY_FILTERS, query: 'cardiology ahmed' }))).toEqual(['Dr. Ahmed Saleh'])
  })

  it('ignores accents, case and a typed "Dr"', () => {
    expect(names(filterDoctors(doctors, { ...EMPTY_FILTERS, query: 'DR HELENE' }))).toEqual(['Dr. Hélène Martin'])
  })

  it('filters by specialty and by clinic', () => {
    expect(names(filterDoctors(doctors, { ...EMPTY_FILTERS, specialty: 'Cardiology', sort: 'name' }))).toEqual([
      'Dr. Ahmed Saleh',
      'Dr. Zainab Rahman',
    ])
    expect(
      names(filterDoctors(doctors, { ...EMPTY_FILTERS, clinic: 'Medcare Medical Centre Jumeirah', sort: 'name' })),
    ).toEqual(['Dr. Ahmed Saleh', 'Dr. Hélène Martin'])
  })

  it('returns nothing when no doctor matches', () => {
    expect(filterDoctors(doctors, { ...EMPTY_FILTERS, query: 'neurosurgery' })).toEqual([])
  })
})

describe('filterOptions', () => {
  it('lists specialties and clinics with counts, sorted by name', () => {
    const { specialties, clinics } = filterOptions(doctors)
    expect(specialties).toEqual([
      { value: 'Cardiology', count: 2 },
      { value: 'Dermatology', count: 1 },
      { value: 'Orthopaedics', count: 1 },
    ])
    expect(clinics).toEqual([
      { value: 'Medcare Hospital Al Safa', count: 3 },
      { value: 'Medcare Medical Centre Jumeirah', count: 2 },
    ])
  })
})

describe('hasActiveFilters', () => {
  it('ignores the sort order and blank queries', () => {
    expect(hasActiveFilters({ ...EMPTY_FILTERS, sort: 'name', query: '  ' })).toBe(false)
    expect(hasActiveFilters({ ...EMPTY_FILTERS, specialty: 'Cardiology' })).toBe(true)
  })
})
