import { MapPin, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { LogoMark } from '../../components/ui/Logo'
import { config } from '../../config'
import { describeRole } from '../../lib/doctorRole'
import { formatDayLong, formatTime } from '../../lib/clinicTime'
import type { Clinic, Doctor } from '../../types'
import styles from './BookingModal.module.css'

interface BookingSuccessProps {
  doctor: Doctor
  clinic: Clinic
  date: string
  startsAt: string | null
  reference: string
  onClose: () => void
}

/** Live mode shows real Medcare times, but booking is simulated, so it says so plainly. */
const SIMULATED_ON_REAL_DATA = config.apiMode === 'live'

/** The confirmation, set as the appointment card a clinic would hand you. */
export function BookingSuccess({ doctor, clinic, date, startsAt, reference, onClose }: BookingSuccessProps) {
  const headingRef = useRef<HTMLHeadingElement>(null)

  // The form just disappeared; move focus to the result so it is read out.
  useEffect(() => headingRef.current?.focus(), [])

  return (
    <div className={styles.success}>
      <button type="button" className={`${styles.close} ${styles.successClose}`} onClick={onClose} aria-label="Close">
        <X size={16} aria-hidden="true" />
      </button>

      <div className={styles.successHeading}>
        <h2 id="booking-title" ref={headingRef} tabIndex={-1} className={styles.successTitle}>
          {SIMULATED_ON_REAL_DATA ? 'Demo booking confirmed' : 'You’re booked'}
        </h2>
        <p className={styles.successLede}>
          {SIMULATED_ON_REAL_DATA
            ? `${doctor.name} had this time free on Medcare. This demo doesn’t make real appointments, so nothing was booked at the clinic.`
            : `Your appointment with ${doctor.name} is confirmed.`}
        </p>
      </div>

      <article className={styles.ticket} aria-label="Appointment">
        <div className={styles.ticketTop}>
          <span className={styles.ticketBrand}>
            <LogoMark size={16} />
            Clinica
          </span>
          <dl className={styles.ticketRef}>
            <dt>{SIMULATED_ON_REAL_DATA ? 'Demo reference' : 'Reference'}</dt>
            <dd className={styles.reference}>{reference}</dd>
          </dl>
        </div>

        <dl className={styles.ticketWhen}>
          <dt className="sr-only">Date</dt>
          <dd className={styles.ticketDate}>{formatDayLong(date)}</dd>
          {startsAt && (
            <>
              <dt className="sr-only">Time</dt>
              <dd className={styles.ticketTime}>
                <span className={styles.ticketClock}>{formatTime(startsAt)}</span>
                <span className={styles.ticketZone}>UAE time</span>
              </dd>
            </>
          )}
        </dl>

        <hr className={styles.tear} />

        <dl className={styles.ticketWho}>
          <div>
            <dt className="sr-only">Doctor</dt>
            <dd>
              <Avatar name={doctor.name} src={doctor.photoUrl} size="sm" />
              <span className={styles.ticketText}>
                <span className={styles.ticketName}>{doctor.name}</span>
                <span className={styles.ticketNote}>{describeRole(doctor)}</span>
              </span>
            </dd>
          </div>
          <div>
            <dt className="sr-only">Clinic</dt>
            <dd>
              <span className={styles.ticketIcon} aria-hidden="true">
                <MapPin size={16} />
              </span>
              <span className={styles.ticketText}>
                <span className={styles.ticketName}>{clinic.name}</span>
                {clinic.address && <span className={styles.ticketNote}>{clinic.address}</span>}
              </span>
            </dd>
          </div>
        </dl>
      </article>

      <Button size="lg" fullWidth onClick={onClose}>
        Done
      </Button>
    </div>
  )
}
