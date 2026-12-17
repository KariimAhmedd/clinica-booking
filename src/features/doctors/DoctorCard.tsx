import { Languages, MapPin } from 'lucide-react'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { formatNextSlot } from '../../lib/clinicTime'
import { describeRole } from '../../lib/doctorRole'
import type { Doctor } from '../../types'
import styles from './DoctorCard.module.css'

interface DoctorCardProps {
  doctor: Doctor
  /** Clinic picked in the filters; shown first. */
  preferredClinic?: string
  onBook: (doctor: Doctor) => void
}

/** The clinic to name first (the one picked in the filters, if any) and how many others there are. */
function clinicSummary(doctor: Doctor, preferred?: string) {
  const first = doctor.clinics.find((clinic) => clinic.name === preferred) ?? doctor.clinics[0]
  return { name: first?.name ?? 'No clinic listed', others: Math.max(0, doctor.clinics.length - 1) }
}

/** "Today at 4:20 PM" → day "Today at", time "4:20 PM", so the time can be set in the schedule face. */
function splitNextSlot(moment: string) {
  const text = formatNextSlot(moment)
  const at = text.lastIndexOf(' at ')
  return { day: text.slice(0, at + ' at'.length), time: text.slice(at + ' at '.length) }
}

function languageSummary(languages: string[]): string {
  const shown = languages.slice(0, 3).join(', ')
  return languages.length > 3 ? `${shown} + ${languages.length - 3}` : shown
}

function NextSlot({ moment }: { moment: string }) {
  const { day, time } = splitNextSlot(moment)
  return (
    <span className={styles.nextValue}>
      <span>
        {day}{' '}
        <time className={styles.clock} dateTime={moment}>
          {time}
        </time>
      </span>
    </span>
  )
}

export function DoctorCard({ doctor, preferredClinic, onBook }: DoctorCardProps) {
  const nameId = `doctor-${doctor.id}-name`
  const clinics = clinicSummary(doctor, preferredClinic)

  return (
    <article className={styles.card} aria-labelledby={nameId}>
      <Avatar name={doctor.name} src={doctor.photoUrl} />

      <div className={styles.details}>
        <h3 id={nameId} className={styles.name}>
          {doctor.name}
        </h3>
        <p className={styles.title}>{describeRole(doctor)}</p>
        {/* Safari drops list semantics when list-style is none, so the role stays. */}
        {/* oxlint-disable-next-line jsx-a11y/no-redundant-roles */}
        <ul className={styles.meta} role="list">
          <li>
            <MapPin size={16} aria-hidden="true" />
            <span className={styles.truncate}>{clinics.name}</span>
            {clinics.others > 0 && <span className={styles.more}>+ {clinics.others} more</span>}
          </li>
          {doctor.languages.length > 0 && (
            <li>
              <Languages size={16} aria-hidden="true" />
              <span className={styles.truncate}>
                <span className="sr-only">Speaks </span>
                {languageSummary(doctor.languages)}
              </span>
            </li>
          )}
        </ul>
      </div>

      <div className={styles.actions}>
        {doctor.nextAvailableAt ? (
          <p className={styles.next}>
            <span className={styles.nextLabel}>Next available</span>
            <NextSlot moment={doctor.nextAvailableAt} />
          </p>
        ) : (
          <p className={`${styles.next} ${styles.nextNone}`}>No open times in the next 30 days</p>
        )}
        <Button
          variant="secondary"
          className={styles.book}
          aria-label={`Book an appointment with ${doctor.name}`}
          onClick={() => onBook(doctor)}
        >
          Book
        </Button>
      </div>
    </article>
  )
}
