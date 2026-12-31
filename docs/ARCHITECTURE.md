# Flight Log: architecture and build contracts

The spec is `docs/SRS.md` (Vietnamese, IEEE 830). This file pins the decisions the
code relies on so separate people (or agents) can build modules in parallel.
When this file and the SRS disagree, the SRS wins, except for the deviations listed at the end.

## Layers (SRS §3, Hình 1)

```
Browser (React client components)  --fetch-->  app/api/*/route.ts  -->  lib/services/*  -->  lib/db (SQLite)
                                                       |                     |
                                                       +--> lib/lookup/* ----+--> AeroDataBox, adsbdb (HTTPS, server only)
Everything business-rule shaped lives in lib/rules (pure, no I/O, safe to import in the browser).
```

- `lib/rules/*`: BR-01..BR-15 and §4.7 algorithms. Pure functions only. No `fs`, no DB, no `process.env`.
- `lib/messages.ts`: every user-facing string (Bảng 29). UI and API use `msg(code, params)`.
- `lib/types.ts`: shared types. snake_case field names everywhere (DB, API JSON, export files).
- `lib/db/schema.ts`, `lib/db/client.ts`, `drizzle/`: schema + migrations. `getDb()` opens `DB_PATH` (default `data/flightlog.db`).
  SQLite function `fl_fold(text)` is registered on every connection (lowercase, strip diacritics) for search.
- `lib/setup/*`: airports CSV parsing (BR-08), aircraft types (Phụ lục C), demo flights F1..F8, `runSetup()`.
- `lib/lookup/*`: LookupService and providers.
- `lib/services/*`: FlightService, ReferenceDataService, StatsService, ImportExportService, SettingsService.
- `lib/api/http.ts`: route helpers (error body, setup guard, body size limit).
- `lib/config.ts` (env, server only), `lib/clock.ts` (today / now), `lib/log.ts` (console logger), `lib/errors.ts` (AppError).
- `app/`: pages (server components that render client components) and `app/api` route handlers.
- `components/`: client components listed in §4.9.4.

Server-only modules (`lib/db`, `lib/config`, `lib/services`, `lib/lookup`, `lib/setup`, `lib/api`) must never be
imported by a file that has `"use client"`. Client code may import `lib/rules`, `lib/messages`, `lib/types`.

## Ownership for the parallel build

| Agent | Owns (may create/edit) | Must not edit |
| --- | --- | --- |
| rules | `lib/rules/**` except `constants.ts`, `text.ts`, `schemas.ts`; `tests/unit/rules/**` | everything else |
| lookup | `lib/lookup/**`; `tests/fixtures/lookup/**`; `tests/unit/lookup/**`; `tests/integration/lookup*.test.ts` | everything else |
| api | `lib/services/**`, `lib/api/**`, `app/api/**`, `scripts/seed-demo.ts`, `scripts/seed-bench.ts`, `tests/integration/**` (except lookup), `tests/helpers/**`, `tests/fixtures/files/**` (add files, keep `airports-small.csv`), `tests/perf/**` | everything else |
| ui | `app/**` except `app/api/**`; `components/**`; `app/globals.css`; `playwright.config.ts`; `tests/e2e/**` | everything else |

Shared files written by the architect (`lib/types.ts`, `lib/messages.ts`, `lib/errors.ts`, `lib/db/*`, `lib/setup/*`,
`lib/config.ts`, `lib/clock.ts`, `lib/log.ts`, `lib/rules/constants.ts`, `lib/rules/text.ts`, `lib/rules/schemas.ts`,
`package.json`, configs): do not edit. If one of them is wrong or missing something, say so in your final report
with the exact change you need; work around it locally in your own files meanwhile. Do not `npm install` new packages.

Signatures in the stub files are the contract. Keep exported names and types exactly. You may add exports.

## Environment variables

| Var | Use |
| --- | --- |
| `DB_PATH` | SQLite file. Default `data/flightlog.db`. Tests use a temp file. |
| `AERODATABOX_API_KEY` | Optional. Server only. |
| `AIRPORTS_CSV_URL` | Optional source for setup: http(s) URL or a file path. Default OurAirports, then the GitHub mirror. |
| `LOOKUP_FIXTURES_DIR` | Test only. Providers read fixtures instead of the network. |
| `NODE_ENV=test` or `FLIGHTLOG_ENV=test` | Enables fixtures and `FLIGHTLOG_TODAY`. |
| `FLIGHTLOG_TODAY` | Test only. Overrides "today" (YYYY-MM-DD). |
| `FLIGHTLOG_LOG=silent` | Mute the logger. |
| `HOST`, `PORT` | Server bind. Default `127.0.0.1:3000` (SR-NF-07). |

## API contract (SRS §4.8, Bảng 24), exact shapes

All JSON. Errors: `{ "error": { "code", "message", "fields"? } }`, `message = msg(code, params)`.
Statuses: 400 E-VALID/E-FN/E-FILE-TYPE/E-FILE-FORMAT, 404 E-NOTFOUND, 409 E-DUP, 413 E-FILE-SIZE, 503 E-SETUP, 500 E-SERVER.
When not set up, every route except `/api/health` returns 503 E-SETUP.

| Method + path | Request | 2xx response |
| --- | --- | --- |
| GET `/api/health` | | `HealthResponse` |
| GET `/api/flights` | `year,q,aircraft,route,sort,order,limit,cursor` | `FlightListResponse` (`items: FlightView[]`, `next_cursor`, `total`) |
| POST `/api/flights?allowDuplicate=true` | `FlightInput` | 201 `FlightView` |
| GET `/api/flights/:id` | | `FlightView` |
| PUT `/api/flights/:id` | `FlightInput` | 200 `FlightView` |
| DELETE `/api/flights/:id` | | 204, no body |
| GET `/api/lookup?flightNumber=&date=` | | `LookupResponse`. Bad number: 400 E-FN with `fields.flight_number = "E-FN"`. Bad/missing date: 400 E-VALID with `fields.date` |
| GET `/api/lookup/status` | | `LookupStatusResponse` |
| GET `/api/airports/search?q=` | | `{ items: Airport[] }` (max 8) |
| GET `/api/aircraft-types/search?q=` | | `{ items: AircraftType[] }` (max 8) |
| GET `/api/stats?year=` | | `StatsResponse` |
| GET/PUT `/api/settings` | PUT `{ unit }` | `SettingsResponse` |
| GET `/api/export?format=json\|csv` | | file download, `Content-Disposition: attachment; filename="flightlog-YYYYMMDD.json"` |
| POST `/api/import` | multipart field `file` | `ImportResult` |

Field error keys in `error.fields` use FlightInput names: `date`, `origin_iata`, `dest_iata`, `flight_number`,
`dep_time`, `arr_time` (E-DURATION from times also goes on `arr_time`), `duration_min`, `aircraft_icao_type`,
`registration`, `seat`, `seat_class`, `airline_name`, `note`.

List cursor: opaque string (offset). Sort keys: `date` (date, then dep_local, then created_at, then id), `flight_number`,
`distance` (distance_km), `duration` (duration_min); ties broken by date desc then id. Default `date desc`.
`route=HAN-SGN` matches both directions. `aircraft` matches `aircraft_icao_type` exactly (case-insensitive).
`q` (SR-F-26) matches, case and accent insensitive, any of: flight_number, origin/dest IATA, origin/dest city,
airline_name, aircraft_icao_type.

## UI data flow

Pages are server components that check `isSetup()` and render `SetupScreen` (M00) when false. Data is fetched by
client components through `/api/*` (so the same API is exercised by e2e tests). Year filter lives in `?year=`.
Unit comes from `GET /api/settings`. Numbers are formatted with `lib/rules/format.ts` only.
Form preview km/time uses `distanceKm` / `computeDuration` from `lib/rules` with the airport lat/lon/tz returned by
`/api/airports/search` (Airport has `tz`). The stored values are always the server's.

## Tests

- `npm test` = Vitest unit + integration (`tests/unit`, `tests/integration`). Never hits the network.
- Integration tests: real SQLite in a temp dir via `tests/helpers/` (api agent). Airports from
  `tests/fixtures/files/airports-small.csv` (1,183 real OurAirports rows incl. every airport in §5.1).
  Route handlers are called directly (`import { GET } from "@/app/api/.../route"` with a `Request`).
- `npm run test:e2e` = Playwright against `next build && next start` on port 3100 with `DB_PATH=.tmp/e2e.db`,
  `FLIGHTLOG_ENV=test`, `LOOKUP_FIXTURES_DIR=tests/fixtures/lookup`, `AIRPORTS_CSV_URL=tests/fixtures/files/airports-small.csv`.
  Chrome at `/usr/bin/google-chrome` (channel `chrome`).
- Test names follow SRS §5.3 IDs, e.g. `it("SR-F-17.2 bay qua đường đổi ngày", ...)`.

## Deviations from the SRS (on purpose)

1. `FLIGHTLOG_ENV=test` also enables fixtures, because `next start` forces NODE_ENV=production and e2e needs fixtures.
2. Setup falls back to the GitHub mirror of OurAirports when the default host is unreachable.
3. Airport count today is 5,467 (SRS says about 5,458 on 16/11/2026; the SRS allows it to vary).
4. tz-lookup returns `Asia/Bangkok` for HAN (same UTC+7, no DST), so durations are unaffected.
