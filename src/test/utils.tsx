import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { vi } from 'vitest'

/** Thursday 14 January 2027, 10:00 in Dubai. */
export const FIXED_NOW = new Date('2027-01-14T06:00:00Z')

/** Freezes the clock (only `Date`; timers stay real so debounces and user-event still run). */
export function freezeTime(at: Date = FIXED_NOW) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(at)
}

/** Renders into `<div id="root">`, as index.html does, so the modal can make the page behind it inert. */
export function renderWithUser(ui: ReactElement) {
  const user = userEvent.setup()
  const container = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'root' }))
  return { user, ...render(ui, { container }) }
}

export type User = ReturnType<typeof userEvent.setup>

/** Opens the booking modal for the first doctor in the list. */
export async function openFirstBooking(user: User) {
  const [bookButton] = await screen.findAllByRole('button', { name: /^Book an appointment with / })
  await user.click(bookButton)
  const dialog = await screen.findByRole('dialog')
  return { bookButton, dialog }
}

/** Picks the first available day, then the first open time on it. */
export async function chooseFirstOpenTime(user: User, dialog: HTMLElement) {
  const days = await within(dialog).findByRole('radiogroup', { name: 'Choose a day' })
  const [day] = within(days).getAllByRole('radio')
  await user.click(day)

  const times = within(dialog).getByRole('region', { name: 'Choose a time' })
  const slots = await within(times).findAllByRole('radio')
  const slot = slots.find((button) => !(button as HTMLButtonElement).disabled)
  if (!slot) throw new Error('No open time on the first available day')
  await user.click(slot)
  return { day, slot }
}
