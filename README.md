# Clinica: book a doctor

A React app for finding a doctor and booking a visit. It uses the real doctor directory of
[Medcare](https://www.medcare.ae) (hospitals and medical centres in Dubai and Sharjah) and follows
the shape of Medcare's own booking APIs.

Built for the Clinica Junior Developer Task.

- **Find a doctor:** search by name or specialty, filter by specialty or clinic, sort by who is free soonest.
- **Book:** pick a clinic (if the doctor works at several), a day, then a time. Confirm, and get a booking reference.
- **Live data:** the hosted site shows Medcare's real doctors, open days and times, read moments ago.
- **Works everywhere:** keyboard, screen readers, phones (the modal becomes a bottom sheet), slow networks and failures.

## Quick start

Needs Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Open http://localhost:5173. No API key or account is needed: by default the app runs in **demo mode**
(see [API modes](#api-modes)).

| Command              | What it does                                    |
| -------------------- | ----------------------------------------------- |
| `npm run dev`        | Start the app in demo mode                      |
| `npm run dev:live`   | Start the app with live Medcare data (needs the relay, see below) |
| `npm test`           | Run the tests once                              |
| `npm run test:watch` | Run the tests on every change                   |
| `npm run typecheck`  | Type-check the project                          |
| `npm run lint`       | Lint with oxlint (React, TypeScript, a11y)      |
| `npm run build`      | Type-check and build to `dist/`                 |
| `npm run preview`    | Serve the production build                      |

## API modes

The API base URL is set in one place, `VITE_API_BASE_URL` (default `/api`), read by
[`src/config.ts`](src/config.ts). Copy [`.env.example`](.env.example) to `.env.local` to change it.

| Mode             | Doctors                                | Days and times                    | Bookings  |
| ---------------- | -------------------------------------- | --------------------------------- | --------- |
| `mock` (default) | 602 real Medcare doctors (a December 2026 snapshot of the ~650 listed) | Simulated, relative to today | Simulated |
| `live`           | **Live from Medcare**                  | **Live from Medcare**             | Simulated |

**Demo mode** needs nothing: [Mock Service Worker](https://mswjs.io) answers the app's requests
inside the browser, in Medcare's real response format. Nothing in the app code knows it is
talking to a mock.

**Live mode** reads the real Medcare API. A live build contains no mock code or demo data at all
(`main.tsx` drops it at build time). Bookings are still simulated: a real booking needs the
patient to sign in on Medcare with an SMS code, and would reserve a real slot at a real clinic.
The confirmation screen says so.

### How live mode reaches Medcare

Medcare's API only answers internet connections in the UAE (a Radware firewall returns 403 to
everyone else, other Gulf countries included) and only its own website (CORS). Free hosts have no
UAE servers, so live data takes one extra hop:

```
browser ──/api/*──▶ gateway ──Apify token──▶ relay (Apify, UAE IP) ──▶ api.medcare.ae
                    server/medcareGateway.ts      relay/
                    (Vercel Function, or the      (an Apify Server Actor that sleeps
                     Vite dev server locally)      when idle)
```

- **The relay** ([`relay/`](relay)) is a small Node server with no dependencies. It runs inside
  Apify, whose runs get a UAE residential IP through Apify Proxy. It keeps Medcare's guest session
  and can read three endpoints only: doctor search, open days and time slots.
- **The gateway** ([`server/medcareGateway.ts`](server/medcareGateway.ts)) is the site's `/api`.
  It keeps the Apify token on the server, forwards those three reads, simulates the booking call,
  and answers 404 to everything else, so nothing that changes data can reach Medcare.
- **Caching** keeps it quick and cheap: time slots for 20 seconds, open days for 1 minute, the
  doctor directory for 10 minutes (Vercel's CDN and a small in-memory cache).
- **When live data is down** (relay asleep and failing, Apify credit used up, Medcare down), the app
  shows its normal error state with **Try again**. It never switches to old or made-up data.

To run live mode locally:

1. Deploy the relay to your Apify account (free plan): put `APIFY_TOKEN=...` in `.env.local`, then
   run `node relay/deploy.mjs`. It prints the relay's URL.
2. Add `MEDCARE_RELAY_URL=<that URL>` to `.env.local`.
3. `npm run dev:live`.

Cost on Apify's free plan ($5 of credit a month): the relay uses 256 MB and stops after 5 idle
minutes, so a visit costs a fraction of a cent. Measured on the hosted site on 2026-12-16: about
2 seconds to wake the relay; uncached, the whole directory loads in about 5 seconds (the relay
spreads requests over four UAE connections), open days in about 1.5 seconds and times in under
1 second. Cached answers come from Vercel's CDN in about 0.2 seconds.

The four Medcare APIs (doctors, availability, time slots, bookings) are documented in
[`docs/API.md`](docs/API.md), with real captured responses in [`docs/api-samples/`](docs/api-samples).

### Demo scenarios

In demo mode, add `?scenario=` to the URL to see the states that are hard to trigger by hand:

| URL                           | What happens                                            |
| ----------------------------- | ------------------------------------------------------- |
| `/?scenario=doctors-error`    | Loading doctors fails once; **Try again** works         |
| `/?scenario=booking-error`    | Confirming fails once; **Try again** books              |
| `/?scenario=slot-taken`       | Someone else takes your time first; you pick another    |
| `/?scenario=no-availability`  | No doctor has free days                                 |
| `/?scenario=slow`             | Every response takes about 3 seconds (loading states)   |

## Folder structure

```
src/
  main.tsx, App.tsx        Start-up (fonts, styles, mock API) and the page layout
  config.ts                API base URL and mode, read from env variables
  types.ts                 The app's own data types (Doctor, Clinic, TimeSlot, ...)
  api/                     Everything that talks to the server
    client.ts                fetch wrapper: base URL, headers, guest token, errors
    endpoints.ts             Medcare paths and query formats
    medcare.types.ts         Raw Medcare response types
    mappers.ts               Raw Medcare data -> app types (the only place that knows both)
    doctors.ts, schedule.ts, bookings.ts    One file per API
  features/
    doctors/               DoctorDirectory, DoctorFilters, DoctorList, DoctorCard, filterDoctors
    booking/               BookingModal, ClinicPicker, DayPicker, SlotPicker, BookingSuccess, bookingReducer
  components/ui/           Button, Dialog, Avatar, Notice, Skeleton
  hooks/                   useAsync (the fetch hook), useFocusTrap, useRadioGroup, useModalBackground, ...
  lib/                     Clinic time zone and date formatting, doctor role text
  styles/                  Design tokens (colour, type, spacing) and global styles
  mocks/                   Demo API: request handlers, doctor snapshot, schedule generator, scenarios
  test/                    Test setup (MSW in Node) and helpers
server/medcareGateway.ts   Live mode's /api: forwards reads to the relay, simulates bookings, refuses the rest
api/medcare.ts             The gateway as a Vercel Function (vercel.json routes /api/* to it)
relay/                     The Apify Server Actor that reads Medcare from a UAE IP, and deploy.mjs
docs/                      API notes and real response samples
```

Components never see raw API data: `api/mappers.ts` turns Medcare's responses into the types in
`types.ts`. If the API changes, only `api/` changes.

## Decisions

**Time zone.** Medcare returns slot times in UTC. All dates and times are shown in clinic time
(Asia/Dubai, UTC+4), whatever the visitor's own time zone, and the modal says so. "Today" also
means today in Dubai. Dates are formatted as the brief asks: `Fri, 15 Jan 2027` and `2:30 PM`.

**Only bookable choices.** The day picker lists days with free times only, from today up to 30 days
ahead. Taken and past times are shown but disabled (struck through), so the shape of the day stays
visible. The clock is checked every 30 seconds, so a time that starts while the modal is open becomes
unavailable.

**Several clinics.** Many doctors work at more than one clinic, with different days at each. The
modal starts at the clinic picked in the filters, or else the one where the doctor is free soonest.

**Booking conflicts.** If someone else books the time first (HTTP 409), the message says so, the
time is cleared and the times reload. Other failures keep the choice and offer **Try again**.

**Data fetching.** A small `useAsync` hook rather than a library: it aborts the old request when
its inputs change or the component unmounts, so a slow answer can never overwrite a newer one, and
it offers `reload()` for retry buttons. The booking steps use `useReducer`, where each choice clears
the choices after it.

**Search.** Medcare's search endpoint ignores text queries, so the app loads the directory once
(the first page of 100, then the remaining pages in parallel) and filters in the browser, which is
instant for about 650 doctors. Search ignores accents and a typed "Dr".

**Accessibility.**
- The modal is a real dialog. Focus moves into it, Tab stays inside it, and focus returns to the
  **Book** button when it closes. The page behind is `inert`. It closes with Escape, the close
  button or a click on the backdrop.
- Day, time and clinic choices are radio groups (WAI-ARIA pattern): one Tab stop each, with arrow
  keys, Home and End.
- Every control has a label. Book buttons say who they book ("Book an appointment with Dr. ...").
  Loading, results and errors are announced.
- Text and controls meet WCAG AA contrast. Animation is reduced when the system asks for it.

**Styling.** CSS Modules with design tokens in [`src/styles/tokens.css`](src/styles/tokens.css),
with no UI kit. One cool neutral ramp, and the green accent kept for selections and the main
action. Fonts are Instrument Sans for the interface and Geist Mono for times and dates, bundled
with the app. Icons come from Lucide at one size and stroke. The visual pass followed the
[unslop](https://github.com/heydamir/unslop) checklist by Damir Sokolovsky (CC BY 4.0).

**Tooling.** Vite, React 19, TypeScript in strict mode, oxlint, Vitest and React Testing Library.

## Tests

```bash
npm test
```

The tests use the same mock API as the demo, run in Node with MSW, and query the page by role
and label, the way a user or screen reader finds things.

- **Booking flow:** choose a day and a time, confirm, and see the reference. Also: a failed booking
  and its retry, a slot taken by someone else, a doctor with no open days, closing with Escape, the
  close button or the backdrop with focus returned, Tab staying inside the modal, and arrow keys in
  the day picker.
- **Doctor list:** loading, error and retry, search, the empty state, the specialty filter, and
  showing more doctors.
- **Logic:** time zone formatting, filtering and sorting, the booking reducer, the API mappers, and
  `useAsync` (a late answer for old inputs is ignored; retry works).
- **Live mode's server side:** the gateway forwards only the three reads (with the Apify token and
  the query unchanged), caches them, answers the guest token itself, simulates bookings, refuses
  every other path, and reports `LIVE_UNAVAILABLE` when the relay is missing, down or out of credit.
  The relay reads only those three paths, through a UAE IP.

## Deploying

**Live site:** https://clinica-booking-seven.vercel.app (Vercel, live Medcare data).

**Vercel (live data).** [`vercel.json`](vercel.json) builds in live mode and sends `/api/*` to the
gateway function. In the Vercel project, set two environment variables, then deploy:

| Variable            | Value                                                                 |
| ------------------- | --------------------------------------------------------------------- |
| `MEDCARE_RELAY_URL` | The relay URL from `node relay/deploy.mjs`                            |
| `APIFY_TOKEN`       | An Apify token that can run the relay. Create one scoped to just the `medcare-relay` Actor (Apify Console → Settings → API & Integrations). |

**Any static host (demo mode).** `npm run build` creates a static site in `dist/` that runs in demo
mode from the domain root (the mock service worker ships in `public/`). For a sub-path, build with
`npx vite build --base=/your-path/`. GitHub Pages works for demo mode, but it can't run the gateway,
so it can't show live data.

## What I would add next

- **Real bookings:** patient sign-in with Medcare's SMS code, then the real booking call, plus
  cancelling and rescheduling.
- **Arabic:** translations and a right-to-left layout.
- **Filters in the URL,** so a search can be shared and survives a reload.
- **A request cache** (for example TanStack Query) so going back to a doctor or day is instant.
- **More dates:** a month calendar for booking beyond 30 days.
- **End-to-end tests** in real browsers (Playwright) and automated accessibility checks (axe).
- **Ratings** on doctor cards, if Medcare's API adds them. It has none today.
