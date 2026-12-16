# Medcare booking APIs

The task PDF (section 3) asks for four APIs: **doctors, availability, time slots and bookings**.
All four live on `https://api.medcare.ae`. They were captured on 2026-12-16 from a real
browser session on booking.medcare.ae, run through a UAE IP because the site only answers
requests from the UAE. Real responses are saved in [`api-samples/`](api-samples/); the
guest token is replaced by `<GUEST_TOKEN>`.

| # | PDF name | Endpoint | Sample |
|---|----------|----------|--------|
| 0 | (auth) | `POST /auth/realms/medcare-patient/v1/guestToken` | [01](api-samples/01-guest-token.json) |
| 1 | Doctors | `GET /search-service/api/search` | [02](api-samples/02-doctors-search.json) |
| – | Doctor detail (optional) | `GET /search-service/api/doctor/detail/{id}` | [03](api-samples/03-doctor-detail.json) |
| 2 | Availability (days) | `GET /search-service/api/slot/availibility` | [04](api-samples/04-slot-availability.json) |
| 3 | Time slots | `GET /search-service/api/slot` | [05](api-samples/05-slots.json) |
| 4 | Bookings | `/booking-service/api/en/appointments/doctor/{doctorId}/facility/{facilityId}/slot/{slotId}/book` | none (see below) |

## Common headers

Every call after the token sends:

```
authorization: guest-token <token>
client-id: web
source: MEDCARE
platform: web
```

CORS only allows `https://booking.medcare.ae`, so a browser app on another origin needs a
server in between. Requests must also come from a UAE IP (a Radware firewall answers 403 to
everyone else). This app's live mode uses the gateway in `server/medcareGateway.ts` and the relay
in `relay/`, which runs inside Apify with a UAE residential IP. Plain HTTPS from Node works
there; no browser is needed (tested 2026-12-16).

## 0. Guest token

`POST /auth/realms/medcare-patient/v1/guestToken` with no body, headers `client-id: web` and
`deviceid: <any string>`.

```json
{ "body": { "success": true, "guestToken": "<JWT>", "expiresIn": 86000, "tokenType": "Bearer" },
  "success": true, "errors": [] }
```

`expiresIn` is in seconds (about 24 h).

## 1. Doctors

`GET /search-service/api/search?q=&lat=25.2597889&lon=55.2912179&page=1&pageSize=12&sort=no&includeDoctors=true&includeFacets=true&includeSpeciality=false&includeFacility=false`

- `doctors.data[]`: the doctor cards. `doctors.totalItems` is 652 today; pages are 1-based.
- Card fields used by the app: `id`, `displayName`, `displaySubtitle` ("Specialist Dermatology"),
  `displaySpecialization`, `profileImageWeb`, `displayLanguages`, `gender`.
- `facilityDetails[]`: one entry per clinic the doctor works at. Each entry has `id`
  (facility id, used for booking), `displayName`, `doctorHisId` and `facilityRegistrationNumber`
  (both needed for availability and slots), plus `offlineSlot`, the next free slot.
- `facetList[]`: ready-made filters with keys `sort`, `gender`, `facility` (31),
  `specialization` (43), `language` (15) and `location`. Useful for the search/filter bonus.
- There is **no rating field**. The PDF lists rating as optional, so the app can leave it out.
- Paging: with `sort=name-asc` and `pageSize=100`, pages 1–6 return 552 unique doctors and page 7
  is empty, although `totalItems` says 652 (2026-12-16). The app loads every page and removes
  duplicates, so it shows whatever Medcare actually returns.

## 2. Availability (days)

`GET /search-service/api/slot/availibility?q=doctorHisId:{doctorHisId}:startTime:{from}$,{to}`

`availibility` is misspelled in the real URL. Dates are `YYYY-MM-DD`; the site asks for
90 days ahead. Example: `q=doctorHisId:aashim.kukreja:startTime:2026-12-16$,2027-03-15`.

```json
{ "facility": [ { "facilityRegistrationNumber": "TM",
    "slotAvailability": [ { "date": "2026-12-22", "availableOfflineSlots": true,
      "numberOfOfflineSlots": 8, "availableOnlineSlots": false, "numberOfOnlineSlots": 0,
      "slotTypeAvailabilityOrder": ["offline"] } ] } ],
  "anySlotAvailable": true, "allowedNumberOfDays": 30,
  "slotNotAvailableMessage": "Doctor is not available" }
```

One block per facility, one entry per day, including days with no slots. The day buttons
are the dates where `availableOfflineSlots` or `availableOnlineSlots` is true.

## 3. Time slots

`GET /search-service/api/slot?q=doctorHisId:{doctorHisId}:startTime:{date}$,{date}:appointmentMode:offline:facilityRegistrationNumber:{facilityRegistrationNumber}`

```json
{ "data": [ { "slotId": "19039332", "startTime": "2026-12-22T06:40:00Z",
  "endTime": "2026-12-22T07:00:00Z", "facilityRegistrationNumber": "TM",
  "appointmentMode": ["offline"], "statusText": "Available", "slotTime": "6:40 - 7:00",
  "isWalkIn": false } ] }
```

Times are UTC. Dubai is UTC+4, so `06:40Z` is **10:40 AM** at the clinic. Format
`startTime` in the `Asia/Dubai` time zone, not with `slotTime`, which is still in UTC.

## 4. Bookings

Found in the site's API config (JS chunk `185-*.js`), not captured live:

```
APPOINTMENT.book(doctorId, facilityId, slotId) =
  /booking-service/api/en/appointments/doctor/{doctorId}/facility/{facilityId}/slot/{slotId}/book
```

For example doctor `286`, facility `26` (Meadows) and slot `19039332`. The same config also
has get-details, list-by-user, cancel and reschedule endpoints.

Not confirmed:
- the HTTP method (almost certainly `POST`) and the request body;
- the auth it needs. On the real site, booking comes after a patient sign-in with an SMS
  one-time code, so a guest token is probably not enough.

No booking was sent: that would reserve a real slot at a real clinic. The app should send this
request to a mock (or wait for Clinica's endpoint details) and keep the URL builder in
`src/api/` so the real call is a one-line switch.
