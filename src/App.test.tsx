import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { apiUrl } from './api/client'
import { paths } from './api/endpoints'
import { App } from './App'
import { server } from './test/server'
import { chooseFirstOpenTime, freezeTime, openFirstBooking, renderWithUser } from './test/utils'

const confirmButton = (dialog: HTMLElement) => within(dialog).getByRole('button', { name: /confirm booking/i })

const failBookingOnce = (status: number, body: object) =>
  server.use(http.post(apiUrl(paths.book), () => HttpResponse.json(body, { status }), { once: true }))

describe('Booking an appointment', () => {
  beforeEach(() => freezeTime())

  it('books a time from the doctor list', async () => {
    const { user } = renderWithUser(<App />)
    const { bookButton, dialog } = await openFirstBooking(user)

    // The dialog is named after the doctor and focus moves into it.
    const doctorName = bookButton.getAttribute('aria-label')!.replace(/^Book an appointment with /, '')
    expect(dialog).toHaveAccessibleName(`Book an appointment with ${doctorName}`)
    expect(within(dialog).getByRole('heading', { level: 2, name: doctorName })).toHaveFocus()
    expect(confirmButton(dialog)).toBeDisabled()

    const { day, slot } = await chooseFirstOpenTime(user, dialog)
    expect(day).toHaveAttribute('aria-checked', 'true')
    expect(day).toHaveAccessibleName(/^\w+day, \d{1,2} \w+ 2027, \d+ slots?$/)
    expect(slot).toHaveAttribute('aria-checked', 'true')
    expect(slot).toHaveTextContent(/^\d{1,2}:\d{2} (AM|PM)$/)
    expect(within(dialog).getByText('Your appointment').nextSibling).toHaveTextContent(
      new RegExp(`^\\w{3}, \\d{1,2} \\w{3} 2027 at ${slot.textContent}$`),
    )

    await user.click(confirmButton(dialog))

    const heading = await within(dialog).findByRole('heading', { name: 'You’re booked' })
    expect(heading).toHaveFocus()
    expect(within(dialog).getByText(/^MC-[A-Z0-9]{6}$/)).toBeInTheDocument()
    expect(within(dialog).getByText(slot.textContent!)).toBeInTheDocument()
    expect(within(dialog).getByText('UAE time')).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(bookButton).toHaveFocus()
  })

  it('shows an error when booking fails, and books on retry', async () => {
    failBookingOnce(503, { success: false, errors: [{ message: 'Booking service unavailable' }] })
    const { user } = renderWithUser(<App />)
    const { dialog } = await openFirstBooking(user)
    await chooseFirstOpenTime(user, dialog)

    await user.click(confirmButton(dialog))

    const alert = await within(dialog).findByRole('alert')
    expect(alert).toHaveTextContent('We couldn’t confirm your booking')
    await user.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await within(dialog).findByRole('heading', { name: 'You’re booked' })).toBeInTheDocument()
  })

  it('asks for another time when the slot was just taken', async () => {
    failBookingOnce(409, { success: false, errors: [{ code: 'SLOT_UNAVAILABLE', message: 'Slot taken' }] })
    const { user } = renderWithUser(<App />)
    const { dialog } = await openFirstBooking(user)
    await chooseFirstOpenTime(user, dialog)

    await user.click(confirmButton(dialog))

    const alert = await within(dialog).findByRole('alert')
    expect(alert).toHaveTextContent('That time was just taken')
    expect(alert).toHaveTextContent('Please choose another time.')
    expect(within(alert).queryByRole('button')).not.toBeInTheDocument()
    expect(confirmButton(dialog)).toBeDisabled()

    // The times reload; choosing one clears the message and books.
    const times = within(dialog).getByRole('region', { name: 'Choose a time' })
    const slots = await within(times).findAllByRole('radio')
    await user.click(slots.find((button) => !(button as HTMLButtonElement).disabled)!)
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument()
    await user.click(confirmButton(dialog))
    expect(await within(dialog).findByRole('heading', { name: 'You’re booked' })).toBeInTheDocument()
  })

  it('says when a doctor has no open days, and leaves out the time step', async () => {
    server.use(http.get(apiUrl(paths.availability), () => HttpResponse.json({ facility: [] })))
    const { user } = renderWithUser(<App />)
    const { dialog } = await openFirstBooking(user)

    expect(await within(dialog).findByText('No open days in the next 30 days')).toBeInTheDocument()
    expect(within(dialog).queryByRole('region', { name: 'Choose a time' })).not.toBeInTheDocument()
    expect(confirmButton(dialog)).toBeDisabled()
  })

  it('closes with Escape, the close button and the backdrop, returning focus each time', async () => {
    const { user } = renderWithUser(<App />)

    const first = await openFirstBooking(user)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(first.bookButton).toHaveFocus()

    const second = await openFirstBooking(user)
    await user.click(within(second.dialog).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(second.bookButton).toHaveFocus()

    const third = await openFirstBooking(user)
    await user.click(screen.getByTestId('dialog-backdrop'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(third.bookButton).toHaveFocus()
  })

  it('keeps focus inside the dialog and supports arrow keys in the day picker', async () => {
    const { user } = renderWithUser(<App />)
    const { dialog } = await openFirstBooking(user)
    const days = await within(dialog).findByRole('radiogroup', { name: 'Choose a day' })
    const [firstDay, secondDay] = within(days).getAllByRole('radio')

    // One Tab stop per group; Tab never leaves the dialog.
    for (let i = 0; i < 12; i++) {
      await user.tab()
      expect(dialog).toContainElement(document.activeElement as HTMLElement)
    }

    firstDay.focus()
    await user.keyboard('{ArrowRight}')
    expect(secondDay).toHaveFocus()
    expect(secondDay).toHaveAttribute('aria-checked', 'true')
    await waitFor(() =>
      expect(within(dialog).getByRole('region', { name: 'Choose a time' })).not.toHaveTextContent(
        'Choose a day to see available times',
      ),
    )
  })
})
