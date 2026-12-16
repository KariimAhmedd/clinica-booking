import type { Doctor } from '../types'

const STOP_WORDS = new Set(['and', 'of', 'the'])

/** Lowercase, with British "ae"/"oe" as in American spelling: "Paediatrics" -> "pediatrics". */
const spelling = (value: string) => value.toLowerCase().replace(/ae|oe/g, 'e')

/**
 * A pattern for one specialty word. Long words match on their first four
 * letters, so "Dental" finds "Dentist" and "Orthopaedics" finds "Orthopedic";
 * short words like "ENT" must match whole.
 */
function wordPattern(word: string): RegExp {
  const lower = spelling(word)
  return lower.length <= 4 ? new RegExp(`\\b${lower}\\b`) : new RegExp(`\\b${lower.slice(0, 4)}`)
}

/**
 * One line that always conveys the specialty. A title that already names it is
 * kept ("Specialist Dermatology", "General Dentist"); otherwise the specialty
 * goes first ("Dermatology · Laser Hair Technician", "ENT · Specialist Otolaryngology").
 */
export function describeRole({ title, specialty }: Pick<Doctor, 'title' | 'specialty'>): string {
  if (!title) return specialty
  const words = specialty.split(/[^A-Za-z]+/).filter((word) => word && !STOP_WORDS.has(word.toLowerCase()))
  const namesSpecialty = words.every((word) => wordPattern(word).test(spelling(title)))
  return namesSpecialty ? title : `${specialty} · ${title}`
}
