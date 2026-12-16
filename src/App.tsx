import { useCallback, useState } from 'react'
import { config } from './config'
import { BookingModal } from './features/booking/BookingModal'
import { DoctorDirectory } from './features/doctors/DoctorDirectory'
import type { Doctor } from './types'
import styles from './App.module.css'

interface BookingTarget {
  doctor: Doctor
  preferredClinic?: string
}

function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="var(--brand)" />
      <path d="M20.6 11.2a6.4 6.4 0 1 0 0 9.6" fill="none" stroke="var(--paper)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

export function App() {
  const [booking, setBooking] = useState<BookingTarget | null>(null)
  const closeBooking = useCallback(() => setBooking(null), [])

  return (
    <>
      <a className={styles.skipLink} href="#main">
        Skip to doctors
      </a>

      <header className={styles.header}>
        <div className={styles.container}>
          <a className={styles.brand} href={import.meta.env.BASE_URL} aria-label="Clinica, home">
            <Logo />
            <span>Clinica</span>
          </a>
          <div className={styles.headerMeta}>
            <p className={styles.region}>Dubai &amp; Sharjah</p>
            <p className={styles.source} data-live={config.apiMode === 'live'}>
              <span className={styles.sourceDot} aria-hidden="true" />
              {config.apiMode === 'live' ? 'Live Medcare data' : 'Demo data'}
            </p>
          </div>
        </div>
      </header>

      <main id="main" className={styles.container} tabIndex={-1}>
        <DoctorDirectory onBook={(doctor, preferredClinic) => setBooking({ doctor, preferredClinic })} />
      </main>

      <footer className={styles.footer}>
        <div className={styles.container}>
          <p>All times are UAE time (GST, UTC+4).</p>
          <p>
            {config.apiMode === 'live'
              ? 'Doctors, open days and times are live from Medcare. Booking is a demo: no appointment is made.'
              : 'Demo mode: real Medcare doctor directory (December 2026 snapshot) with simulated schedules and bookings.'}
          </p>
        </div>
      </footer>

      <BookingModal doctor={booking?.doctor ?? null} preferredClinic={booking?.preferredClinic} onClose={closeBooking} />
    </>
  )
}
