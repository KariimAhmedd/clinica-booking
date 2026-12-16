import { Check, MapPin } from 'lucide-react'
import { useRadioGroup } from '../../hooks/useRadioGroup'
import type { Clinic } from '../../types'
import styles from './BookingModal.module.css'

interface ClinicPickerProps {
  clinics: Clinic[]
  selectedId: string | null
  onSelect: (clinicId: string) => void
}

/** One clinic: shown as a fact. Several: a choice, since days and times differ per clinic. */
export function ClinicPicker({ clinics, selectedId, onSelect }: ClinicPickerProps) {
  const radio = useRadioGroup({ ids: clinics.map((clinic) => clinic.id), selectedId, onSelect })

  if (clinics.length === 1) {
    const [clinic] = clinics
    return (
      <section className={styles.step} aria-labelledby="step-clinic">
        <h3 id="step-clinic" className={styles.stepTitle}>
          Clinic
        </h3>
        <p className={styles.clinicFact}>
          <MapPin size={18} aria-hidden="true" />
          <span>
            <span className={styles.clinicName}>{clinic.name}</span>
            {clinic.address && <span className={styles.clinicArea}>{clinic.address}</span>}
          </span>
        </p>
      </section>
    )
  }

  return (
    <section className={styles.step} aria-labelledby="step-clinic">
      <h3 id="step-clinic" className={styles.stepTitle}>
        Choose a clinic
      </h3>
      <div role="radiogroup" aria-labelledby="step-clinic" className={styles.clinics}>
        {clinics.map((clinic) => (
          <button key={clinic.id} type="button" className={styles.clinic} {...radio(clinic.id)}>
            <span className={styles.clinicText}>
              <span className={styles.clinicName}>{clinic.name}</span>
              {clinic.area && <span className={styles.clinicArea}>{clinic.area}</span>}
            </span>
            <span className={styles.clinicCheck} aria-hidden="true">
              <Check size={14} strokeWidth={3} />
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
