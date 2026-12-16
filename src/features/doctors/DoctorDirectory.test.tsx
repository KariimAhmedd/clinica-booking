import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiUrl } from '../../api/client'
import { paths } from '../../api/endpoints'
import { server } from '../../test/server'
import { freezeTime, renderWithUser } from '../../test/utils'
import { DoctorDirectory } from './DoctorDirectory'

const status = () => screen.getByRole('status')
const cards = () => screen.queryAllByRole('article')

describe('DoctorDirectory', () => {
  beforeEach(() => freezeTime())

  it('shows a loading state, then the first page of doctors', async () => {
    renderWithUser(<DoctorDirectory onBook={vi.fn()} />)

    expect(status()).toHaveTextContent('Loading doctors')
    await waitFor(() => expect(status()).toHaveTextContent(/^\d+ doctors$/))
    expect(cards()).toHaveLength(12)
    expect(screen.getByText(/^Showing 12 of \d+$/)).toBeInTheDocument()
  })

  it('shows an error with a retry that works', async () => {
    server.use(
      http.get(apiUrl(paths.search), () => HttpResponse.json({ errors: [{ message: 'down' }] }, { status: 503 }), {
        once: true,
      }),
    )
    const { user } = renderWithUser(<DoctorDirectory onBook={vi.fn()} />)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('We couldn’t load the doctors')
    await user.click(within(alert).getByRole('button', { name: 'Try again' }))

    await waitFor(() => expect(cards()).toHaveLength(12))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('searches by specialty and shows an empty state with a way back', async () => {
    const { user } = renderWithUser(<DoctorDirectory onBook={vi.fn()} />)
    await waitFor(() => expect(cards()).toHaveLength(12))

    const search = screen.getByRole('searchbox', { name: 'Search' })
    await user.type(search, 'dermatology')
    await waitFor(() => expect(status()).toHaveTextContent(/^\d+ of \d+ doctors$/))
    for (const card of cards()) expect(card).toHaveTextContent(/dermatolog/i)

    await user.clear(search)
    await user.type(search, 'no such doctor')
    const empty = await screen.findByText('No doctors match your search')
    const notice = empty.closest('div')!.parentElement!
    await user.click(within(notice).getByRole('button', { name: 'Clear filters' }))

    expect(search).toHaveValue('')
    await waitFor(() => expect(cards()).toHaveLength(12))
  })

  it('filters by specialty and loads more doctors on request', async () => {
    const { user } = renderWithUser(<DoctorDirectory onBook={vi.fn()} />)
    await waitFor(() => expect(cards()).toHaveLength(12))

    await user.click(screen.getByRole('button', { name: 'Show more doctors' }))
    expect(cards()).toHaveLength(24)

    const specialty = screen.getByRole('combobox', { name: 'Specialty' })
    const cardiology = within(specialty).getByRole('option', { name: /^Cardiology \(\d+\)$/ })
    await user.selectOptions(specialty, cardiology)
    await waitFor(() => expect(status()).toHaveTextContent(/^\d+ of \d+ doctors$/))
    // A new filter starts again from the first page.
    expect(cards().length).toBeLessThanOrEqual(12)
  })

  it('passes the chosen doctor to onBook', async () => {
    const onBook = vi.fn()
    const { user } = renderWithUser(<DoctorDirectory onBook={onBook} />)
    const [first] = await screen.findAllByRole('button', { name: /^Book an appointment with / })

    await user.click(first)

    expect(onBook).toHaveBeenCalledTimes(1)
    expect(first).toHaveAccessibleName(`Book an appointment with ${onBook.mock.calls[0][0].name}`)
  })
})
