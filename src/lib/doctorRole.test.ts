import { describe, expect, it } from 'vitest'
import { describeRole } from './doctorRole'

describe('describeRole', () => {
  it('keeps a title that already names the specialty', () => {
    expect(describeRole({ title: 'Specialist Dermatology', specialty: 'Dermatology' })).toBe('Specialist Dermatology')
  })

  it('recognises other forms of the specialty word', () => {
    expect(describeRole({ title: 'Specialist Orthopaedic Surgery', specialty: 'Orthopaedics' })).toBe(
      'Specialist Orthopaedic Surgery',
    )
    expect(describeRole({ title: 'Consultant Cardiologist', specialty: 'Cardiology' })).toBe('Consultant Cardiologist')
    expect(describeRole({ title: 'Specialist ENT', specialty: 'ENT' })).toBe('Specialist ENT')
    expect(describeRole({ title: 'General Dentist', specialty: 'Dental' })).toBe('General Dentist')
    expect(describeRole({ title: 'Clinical Dietetics', specialty: 'Dietitian' })).toBe('Clinical Dietetics')
  })

  it('treats British and American spellings alike', () => {
    expect(describeRole({ title: 'Specialist Pediatrics', specialty: 'Paediatrics' })).toBe('Specialist Pediatrics')
    expect(describeRole({ title: 'Consultant Obstetrics and Gynecology', specialty: 'Obstetrics and Gynaecology' })).toBe(
      'Consultant Obstetrics and Gynecology',
    )
  })

  it('keeps the specialty when the title is a narrower or less familiar term', () => {
    expect(describeRole({ title: 'Specialist Otolaryngology', specialty: 'ENT' })).toBe('ENT · Specialist Otolaryngology')
    expect(describeRole({ title: 'Specialist Orthodontics', specialty: 'Dental' })).toBe('Dental · Specialist Orthodontics')
    expect(describeRole({ title: 'Consultant Orthopaedic Surgery', specialty: 'Paediatric Orthopaedic' })).toBe(
      'Paediatric Orthopaedic · Consultant Orthopaedic Surgery',
    )
  })

  it('adds the specialty when the title does not name it', () => {
    expect(describeRole({ title: 'Laser Hair Technician', specialty: 'Dermatology' })).toBe(
      'Dermatology · Laser Hair Technician',
    )
  })

  it('falls back to the specialty when there is no title', () => {
    expect(describeRole({ title: '', specialty: 'Cardiology' })).toBe('Cardiology')
  })
})
