import { useMemo, useState } from 'react'
import { fetchDoctors } from '../../api'
import { Button } from '../../components/ui/Button'
import { useAsync } from '../../hooks/useAsync'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import type { Doctor } from '../../types'
import { DoctorFilters } from './DoctorFilters'
import { DoctorList } from './DoctorList'
import { EMPTY_FILTERS, filterDoctors, filterOptions, hasActiveFilters } from './filterDoctors'
import type { DoctorFilterState } from './filterDoctors'
import styles from './DoctorDirectory.module.css'

const PAGE_SIZE = 12

interface DoctorDirectoryProps {
  onBook: (doctor: Doctor, preferredClinic?: string) => void
}

export function DoctorDirectory({ onBook }: DoctorDirectoryProps) {
  const doctors = useAsync((signal) => fetchDoctors(signal), [])
  const [filters, setFilters] = useState<DoctorFilterState>(EMPTY_FILTERS)
  const query = useDebouncedValue(filters.query, 200)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)

  const all = doctors.data
  const { specialty, clinic, sort } = filters
  const options = useMemo(() => (all ? filterOptions(all) : null), [all])
  // Filter on the debounced query so typing stays smooth with 600+ doctors.
  const results = useMemo(
    () => (all ? filterDoctors(all, { query, specialty, clinic, sort }) : []),
    [all, query, specialty, clinic, sort],
  )

  // Start from the first page again whenever the filters change.
  const filterKey = [query, specialty, clinic, sort].join('|')
  const [pagedFilterKey, setPagedFilterKey] = useState(filterKey)
  if (pagedFilterKey !== filterKey) {
    setPagedFilterKey(filterKey)
    setVisibleCount(PAGE_SIZE)
  }

  const clearFilters = () => setFilters((current) => ({ ...EMPTY_FILTERS, sort: current.sort }))

  let summary = 'Loading doctors…'
  // The error notice below says what went wrong; don't announce it twice.
  if (doctors.status === 'error') summary = ''
  if (all) {
    summary =
      results.length === all.length
        ? `${all.length} doctors`
        : `${results.length} of ${all.length} doctors`
  }

  return (
    <section className={styles.directory} aria-labelledby="directory-title">
      <div className={styles.intro}>
        <h1 id="directory-title" className={styles.title}>
          Find a doctor and book a visit
        </h1>
        <p className={styles.lede}>
          Specialists at Medcare hospitals and clinics across Dubai and Sharjah. See who is free soonest, choose a time,
          and confirm.
        </p>
      </div>

      <DoctorFilters value={filters} onChange={setFilters} options={options} loading={doctors.status === 'loading'} />

      <div className={styles.resultsBar}>
        <p className={styles.count} role="status">
          {summary}
        </p>
        {hasActiveFilters(filters) && (
          <Button variant="ghost" onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </div>

      <DoctorList
        status={doctors.status}
        error={doctors.error}
        doctors={results.slice(0, visibleCount)}
        total={results.length}
        preferredClinic={filters.clinic || undefined}
        onBook={(doctor) => onBook(doctor, filters.clinic || undefined)}
        onRetry={doctors.reload}
        onShowMore={() => setVisibleCount((count) => count + PAGE_SIZE)}
        onClearFilters={clearFilters}
      />
    </section>
  )
}
