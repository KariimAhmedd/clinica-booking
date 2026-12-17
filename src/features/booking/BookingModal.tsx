import { CircleExclamationPoint, RotateCw, X } from 'lucide-react'
import { useCallback, useEffect, useReducer, useRef } from 'react'
import { ApiError, createBooking, describeError, fetchAvailableDays, fetchTimeSlots, isAbortError } from '../../api'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { Notice } from '../../components/ui/Notice'
import { useAsync } from '../../hooks/useAsync'
import { useNow } from '../../hooks/useNow'
import { formatDay, formatTime } from '../../lib/clinicTime'
import { describeRole } from '../../lib/doctorRole'
import type { Doctor } from '../../types'
import { BookingSuccess } from './BookingSuccess'
import { bookingReducer, initialBookingState } from './bookingReducer'
import { ClinicPicker } from './ClinicPicker'
import { DayPicker } from './DayPicker'
import { SlotPicker } from './SlotPicker'
import { isBookable } from './slots'
import styles from './BookingModal.module.css'

interface BookingModalProps {
  /** The doctor to book, or null when the modal is closed. */
  doctor: Doctor | null
  preferredClinic?: string
  onClose: () => void
}

export function BookingModal({ doctor, preferredClinic, onClose }: BookingModalProps) {
  return (
    <Dialog open={doctor !== null} onClose={onClose} labelledBy="booking-eyebrow booking-title">
      {/* `key` gives every doctor a fresh booking state. */}
      {doctor && <BookingFlow key={doctor.id} doctor={doctor} preferredClinic={preferredClinic} onClose={onClose} />}
    </Dialog>
  )
}

interface BookingFlowProps {
  doctor: Doctor
  preferredClinic?: string
  onClose: () => void
}

function BookingFlow({ doctor, preferredClinic, onClose }: BookingFlowProps) {
  const [state, dispatch] = useReducer(bookingReducer, { doctor, preferredClinic }, initialBookingState)
  const clinic = doctor.clinics.find((item) => item.id === state.clinicId) ?? null

  const days = useAsync(clinic ? (signal) => fetchAvailableDays(clinic, signal) : null, [clinic?.id, clinic?.code])
  const slots = useAsync(
    clinic && state.date ? (signal) => fetchTimeSlots(clinic, state.date!, signal) : null,
    [clinic?.id, clinic?.code, state.date],
  )

  const now = useNow()
  const selectedSlot = slots.data?.find((slot) => slot.id === state.slotId && isBookable(slot, now)) ?? null
  const submitting = state.submit.status === 'submitting'

  // Cancel a booking request that is still running if the modal closes.
  const submitRequest = useRef<AbortController | null>(null)
  useEffect(() => () => submitRequest.current?.abort(), [])

  const confirm = useCallback(async () => {
    if (!clinic || !selectedSlot) return
    submitRequest.current?.abort()
    const controller = new AbortController()
    submitRequest.current = controller

    dispatch({ type: 'submitStarted' })
    try {
      const confirmation = await createBooking(
        { doctorId: doctor.id, clinicId: clinic.id, slotId: selectedSlot.id },
        controller.signal,
      )
      dispatch({ type: 'submitSucceeded', confirmation })
    } catch (error) {
      if (isAbortError(error)) return
      dispatch({ type: 'submitFailed', error })
      if (error instanceof ApiError && error.kind === 'slot-unavailable') {
        dispatch({ type: 'slotLost' })
        slots.reload()
      }
    }
  }, [clinic, doctor.id, selectedSlot, slots])

  if (state.submit.status === 'confirmed' && clinic && state.date) {
    return (
      <BookingSuccess
        doctor={doctor}
        clinic={clinic}
        date={state.date}
        startsAt={state.submit.confirmation.startsAt ?? slots.data?.find((s) => s.id === state.slotId)?.startsAt ?? null}
        reference={state.submit.confirmation.reference}
        onClose={onClose}
      />
    )
  }

  const failure = state.submit.status === 'failed' ? state.submit.error : null
  // With no open days there is no time to choose, so that step is left out.
  const noOpenDays = days.status === 'success' && days.data.length === 0
  const slotWasTaken = failure instanceof ApiError && failure.kind === 'slot-unavailable'

  return (
    <>
      <header className={styles.header}>
        <Avatar name={doctor.name} src={doctor.photoUrl} size="lg" />
        <div className={styles.heading}>
          <p id="booking-eyebrow" className={styles.eyebrow}>
            Book an appointment with
          </p>
          <h2 id="booking-title" className={styles.doctorName} tabIndex={-1} data-autofocus>
            {doctor.name}
          </h2>
          <p className={styles.doctorTitle}>{describeRole(doctor)}</p>
        </div>
        <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
          <X size={16} aria-hidden="true" />
        </button>
      </header>

      <div className={styles.body}>
        {clinic ? (
          <fieldset className={styles.steps} disabled={submitting}>
            <legend className="sr-only">Appointment details</legend>
            <ClinicPicker
              clinics={doctor.clinics}
              selectedId={state.clinicId}
              onSelect={(clinicId) => dispatch({ type: 'clinicSelected', clinicId })}
            />

            <section className={styles.step} aria-labelledby="step-day">
              <h3 id="step-day" className={styles.stepTitle}>
                Choose a day
              </h3>
              <DayPicker
                days={days}
                selectedDate={state.date}
                onSelect={(date) => dispatch({ type: 'daySelected', date })}
                labelledBy="step-day"
                emptyHint={
                  doctor.clinics.length > 1
                    ? 'Try another clinic above.'
                    : 'Please check back soon, or choose another doctor.'
                }
              />
            </section>

{!noOpenDays && (
              <section className={styles.step} aria-labelledby="step-time">
                <div className={styles.stepHeader}>
                  <h3 id="step-time" className={styles.stepTitle}>
                    Choose a time
                  </h3>
                  <span className={styles.timeZone}>UAE time (GST)</span>
                </div>
                <SlotPicker
                  slots={slots}
                  selectedSlotId={state.slotId}
                  onSelect={(slotId) => dispatch({ type: 'slotSelected', slotId })}
                  now={now}
                />
              </section>
            )}
          </fieldset>
        ) : (
          <Notice icon={<CircleExclamationPoint size={16} />} title="Online booking isn’t available">
            This doctor has no clinic open for online booking.
          </Notice>
        )}
      </div>

      <footer className={styles.footer}>
        {failure !== null && (
          <Notice
            compact
            tone="danger"
            role="alert"
            icon={<CircleExclamationPoint size={16} />}
            title={slotWasTaken ? 'That time was just taken' : "We couldn’t confirm your booking"}
            action={
              slotWasTaken ? undefined : (
                <Button variant="secondary" icon={<RotateCw size={16} aria-hidden="true" />} onClick={confirm}>
                  Try again
                </Button>
              )
            }
          >
            {describeError(failure)}
          </Notice>
        )}

        <div className={styles.summaryRow}>
          <div className={styles.summary} aria-live="polite">
            {selectedSlot && state.date ? (
              <>
                <span className={styles.summaryLabel}>Your appointment</span>
                <span className={styles.summaryValue}>
                  {formatDay(state.date)} at <span className={styles.clock}>{formatTime(selectedSlot.startsAt)}</span>
                </span>
              </>
            ) : (
              <span className={styles.summaryHint}>Choose a day and time to continue</span>
            )}
          </div>
          <Button
            size="lg"
            className={styles.confirm}
            onClick={confirm}
            disabled={!selectedSlot}
            loading={submitting}
            loadingLabel="Booking…"
          >
            Confirm booking
          </Button>
        </div>
      </footer>
    </>
  )
}
