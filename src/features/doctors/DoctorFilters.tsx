import { ChevronDown, Search, X } from 'lucide-react'
import { useRef } from 'react'
import type { ChangeEvent, ReactNode } from 'react'
import type { DoctorFilterState, FilterOption, SortOrder } from './filterDoctors'
import styles from './DoctorFilters.module.css'

interface DoctorFiltersProps {
  value: DoctorFilterState
  onChange: (next: DoctorFilterState) => void
  /** null while the doctors load, or if they failed to load. */
  options: { specialties: FilterOption[]; clinics: FilterOption[] } | null
  loading?: boolean
}

interface SelectFieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
  disabled?: boolean
}

function SelectField({ id, label, value, onChange, children, disabled }: SelectFieldProps) {
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <select
        id={id}
        className={styles.select}
        value={value}
        onChange={(event: ChangeEvent<HTMLSelectElement>) => onChange(event.target.value)}
        disabled={disabled}
      >
        {children}
      </select>
      <ChevronDown className={styles.chevron} size={16} aria-hidden="true" />
    </div>
  )
}

export function DoctorFilters({ value, onChange, options, loading = false }: DoctorFiltersProps) {
  const searchRef = useRef<HTMLInputElement>(null)
  const set = (patch: Partial<DoctorFilterState>) => onChange({ ...value, ...patch })
  const noOptions = options === null

  return (
    <form
      role="search"
      className={styles.filters}
      data-loading={loading}
      onSubmit={(event) => event.preventDefault()}
    >
      <div className={`${styles.field} ${styles.searchField}`}>
        <label htmlFor="doctor-search" className={styles.label}>
          Search
        </label>
        <Search className={styles.searchIcon} size={18} aria-hidden="true" />
        <input
          ref={searchRef}
          id="doctor-search"
          className={styles.input}
          type="search"
          placeholder="Doctor name or specialty"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          value={value.query}
          onChange={(event) => set({ query: event.target.value })}
        />
        {value.query && (
          <button
            type="button"
            className={styles.clear}
            aria-label="Clear search"
            onClick={() => {
              set({ query: '' })
              searchRef.current?.focus()
            }}
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>

      <SelectField
        id="filter-specialty"
        label="Specialty"
        value={value.specialty}
        onChange={(specialty) => set({ specialty })}
        disabled={noOptions}
      >
        <option value="">All specialties</option>
        {options?.specialties.map((option) => (
          <option key={option.value} value={option.value}>
            {option.value} ({option.count})
          </option>
        ))}
      </SelectField>

      <SelectField
        id="filter-clinic"
        label="Clinic"
        value={value.clinic}
        onChange={(clinic) => set({ clinic })}
        disabled={noOptions}
      >
        <option value="">All clinics</option>
        {options?.clinics.map((option) => (
          <option key={option.value} value={option.value}>
            {option.value} ({option.count})
          </option>
        ))}
      </SelectField>

      <SelectField
        id="filter-sort"
        label="Sort by"
        value={value.sort}
        onChange={(sort) => set({ sort: sort as SortOrder })}
      >
        <option value="soonest">Soonest first</option>
        <option value="name">Name (A–Z)</option>
      </SelectField>
    </form>
  )
}
