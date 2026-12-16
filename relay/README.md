# Medcare relay

An [Apify Server Actor](https://docs.apify.com/platform/actors/running/standby) that reads
Medcare's public doctor directory, open days and time slots for the Clinica app's live mode.

Medcare's API only answers connections from the UAE. Inside an Apify run, Apify Proxy provides a
UAE residential IP, so this small server runs there. The site's gateway
(`../server/medcareGateway.ts`) calls it with an Apify token.

| Request | Answer |
| --- | --- |
| `GET /` | `{ "ok": true }`: readiness probe and warm-up |
| `GET /search-service/api/search?...` | Medcare's doctor search, unchanged |
| `GET /search-service/api/slot/availibility?...` | Medcare's open days, unchanged |
| `GET /search-service/api/slot?...` | Medcare's time slots, unchanged |
| anything else | `404` |

It keeps Medcare's guest sessions itself and spreads requests over four UAE IPs (one home
connection is slow for the ~600 kB doctor-list pages). Each connection is reused while it works
and switches to a new IP once if the firewall refuses it. It never books, signs in or reads patient data.

Deploy or update it (needs `APIFY_TOKEN` in the environment or in `../.env.local`):

```bash
node relay/deploy.mjs
```

It runs on 256 MB and stops after 5 idle minutes, so it uses very little of Apify's free credit.
There are no npm dependencies: only Node's built-in modules.
