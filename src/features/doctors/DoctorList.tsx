import { CircleExclamationPoint, RotateCw, SearchX } from 'lucide-react'
import { describeError } from '../../api'
import { Button } from '../../components/ui/Button'
import { Notice } from '../../components/ui/Notice'
import { Skeleton } from '../../components/ui/Skeleton'
import type { Doctor } from '../../types'
import { DoctorCard } from './DoctorCard'
import styles from './DoctorList.module.css'

interface DoctorListProps {
  status: 'idle' | 'loading' | 'success' | 'error'
  error?: unknown
  doctors: Doctor[]
  total: number
  preferredClinic?: string
  onBook: (doctor: Doctor) => void
  onRetry: () => void
  onShowMore: () => void
  onClearFilters: () => void
}

function DoctorCardSkeleton() {
  return (
    <div className={styles.skeletonCard}>
      <Skeleton width="4.5rem" height="4.5rem" radius="12px" />
      <div className={styles.skeletonText}>
        <Skeleton width="42%" height="1.1rem" />
        <Skeleton width="30%" height="0.9rem" />
        <Skeleton width="58%" height="0.8rem" />
      </div>
      <Skeleton className={styles.skeletonButton} width="6.5rem" height="2.5rem" radius="8px" />
    </div>
  )
}

export function DoctorList({
  status,
  error,
  doctors,
  total,
  preferredClinic,
  onBook,
  onRetry,
  onShowMore,
  onClearFilters,
}: DoctorListProps) {
  if (status === 'loading' || status === 'idle') {
    return (
      <div className={styles.list} aria-busy="true">
        <span className="sr-only">Loading doctors</span>
        {Array.from({ length: 5 }, (_, index) => (
          <DoctorCardSkeleton key={index} />
        ))}
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className={styles.panel}>
        <Notice
          tone="danger"
          role="alert"
          icon={<CircleExclamationPoint size={22} />}
          title="We couldn’t load the doctors"
          action={
            <Button variant="secondary" icon={<RotateCw size={16} aria-hidden="true" />} onClick={onRetry}>
              Try again
            </Button>
          }
        >
          {describeError(error)}
        </Notice>
      </div>
    )
  }

  if (total === 0) {
    return (
      <div className={styles.panel}>
        <Notice
          icon={<SearchX size={22} />}
          title="No doctors match your search"
          action={
            <Button variant="secondary" onClick={onClearFilters}>
              Clear filters
            </Button>
          }
        >
          Try another name or specialty, or search all clinics.
        </Notice>
      </div>
    )
  }

  return (
    <>
      {/* Safari drops list semantics when list-style is none, so the role stays. */}
      {/* oxlint-disable-next-line jsx-a11y/no-redundant-roles */}
      <ul className={styles.list} role="list">
        {doctors.map((doctor) => (
          <li key={doctor.id}>
            <DoctorCard doctor={doctor} preferredClinic={preferredClinic} onBook={onBook} />
          </li>
        ))}
      </ul>

      <div className={styles.more}>
        <p className={styles.progress}>
          Showing {doctors.length} of {total}
        </p>
        {doctors.length < total && (
          <Button variant="secondary" onClick={onShowMore}>
            Show more doctors
          </Button>
        )}
      </div>
    </>
  )
}
