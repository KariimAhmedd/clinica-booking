import { Check, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Button } from '../../components/ui/Button'
import { config } from '../../config'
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

export function BookingSuccess({ doctor, clinic, date, startsAt, reference, onClose }: BookingSuccessProps) {
  const headingRef = useRef<HTMLHeadingElement>(null)

  // The form just disappeared; move focus to the result so it is read out.
  useEffect(() => headingRef.current?.focus(), [])

  return (
    <div className={styles.success}>
      <button type="button" className={`${styles.close} ${styles.successClose}`} onClick={onClose} aria-label="Close">
        <X size={20} aria-hidden="true" />
      </button>

      <span className={styles.successIcon} aria-hidden="true">
        <Check size={28} strokeWidth={2.5} />
      </span>
      <h2 id="booking-title" ref={headingRef} tabIndex={-1} className={styles.successTitle}>
        {SIMULATED_ON_REAL_DATA ? 'Demo booking confirmed' : 'You’re booked'}
      </h2>
      <p className={styles.successLede}>
        {SIMULATED_ON_REAL_DATA
          ? `${doctor.name} had this time free on Medcare. This demo doesn’t make real appointments, so nothing was booked at the clinic.`
          : `Your appointment with ${doctor.name} is confirmed.`}
      </p>

      <dl className={styles.receipt}>
        <div>
          <dt>Date</dt>
          <dd>{formatDayLong(date)}</dd>
        </div>
        {startsAt && (
          <div>
            <dt>Time</dt>
            <dd>{formatTime(startsAt)} (UAE time)</dd>
          </div>
        )}
        <div>
          <dt>Clinic</dt>
          <dd>
            {clinic.name}
            {clinic.address && <span className={styles.receiptNote}>{clinic.address}</span>}
          </dd>
        </div>
        <div>
          <dt>{SIMULATED_ON_REAL_DATA ? 'Demo reference' : 'Reference'}</dt>
          <dd className={styles.reference}>{reference}</dd>
        </div>
      </dl>

      <Button size="lg" fullWidth onClick={onClose}>
        Done
      </Button>
    </div>
  )
}
