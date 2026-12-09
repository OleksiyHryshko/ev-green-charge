# GreenCharge UK — EV Smart Charging & UK Energy Mix

Monorepo containing a **Spring Boot (Java 21)** backend and a **React + TypeScript (Vite)** frontend backed by **PostgreSQL** (designed for cloud hosting on **Neon** or **Supabase**).

The application fetches real-time and forecasted Great Britain electricity generation data from the [UK Carbon Intensity API](https://carbon-intensity.github.io/api-definitions/?shell#get-generation-from-to), helps EV drivers identify the cleanest days and optimal 1–6 hour charging windows, and manages persistent, conflict-free EV charger reservations.

---

## Repository Structure

```text
codibly-ev-charger/
├── backend/                 # Spring Boot 4 / Java 21 REST API & JPA persistence
├── frontend/                # React 19 + TypeScript + Vite SPA
├── docker-compose.yml       # Local PostgreSQL 17 for development
└── .env.example             # Environment variable template
```

---

## Key Features Implemented

### 1. UK Energy Mix Analysis (3 Days)
- Aggregates 30-minute generation intervals for **Today**, **Tomorrow**, and **Day After Tomorrow** from `/generation/{from}/{to}`.
- Clean energy share is computed as the sum of `biomass`, `nuclear`, `hydro`, `wind`, and `solar`.
- Highlights the **Cleanest Day** badge and displays a clean-vs-fossil split bar alongside per-source percentage breakdowns.
- **Resilience to partial/unavailable external API**:
  - If a multi-day range request fails, the client falls back to day-by-day chunk queries so partial forecasts still render.
  - Averages are calculated strictly over available intervals, while exposing `intervalCount / expectedIntervalCount` and a `PARTIAL` notice banner.
  - Maintains a short-TTL in-memory cache with stale-cache fallback (`CACHED_FALLBACK`) during transient upstream outages.

### 2. Optimal Charging Window Finder (1–6 Hours)
- Accepts charging duration in whole hours (`1` to `6`), corresponding to `2 × hours` contiguous 30-minute slots.
- Evaluates every contiguous window across the two forecasted days (including windows crossing midnight from one day to the next).
- Checks interval contiguity (`slot[i].from == slot[i-1].to`) so missing intervals in external data are never silently bridged.
- Falls back to nearest upcoming future intervals when the two-day forecast window is incomplete.
- Includes a **1-click "Reserve this optimal window"** action that pre-fills the reservation form.

### 3. EV Charger Reservations & Calendar
- Seeds 4 EV chargers idempotently on startup (`EV-HUB-01` .. `EV-HUB-04`) with location, connector type, and kW rating.
- Enforces all booking rules on the backend:
  - Reservation cannot start in the past (`400 PAST_RESERVATION`).
  - Duration must be `1–6` full hours (`400 VALIDATION_ERROR`).
  - Overlapping active reservations on the **same** charger are rejected (`409 RESERVATION_CONFLICT`), while adjacent back-to-back slots (`10:00–12:00` and `12:00–14:00`) and concurrent bookings on **different** chargers are allowed.
- Reservations can be viewed, filtered by charger/status, and cancelled (`DELETE /api/reservations/{id}`), immediately freeing the slot.
- **Interactive 24-Hour Calendar Matrix**: displays occupied vs free slots across all chargers for any selected day; clicking an empty future slot pre-fills the booking form.

### Bonus Enhancements
- **Light & Dark Theme**: persisted in `localStorage` with `prefers-color-scheme` detection.
- **Bilingual UI (PL / EN)**: instant toggle translating labels, fuel names, date formats, and backend error codes.
- **Custom Half-Hourly SVG Forecast Chart**: plots the 3-day clean energy curve with hover tooltips and highlights the optimal charging window band directly on the timeline.
- **Exports**: download reservations as **CSV** (UTF-8 with BOM) or **iCalendar (`.ics`)** for Google/Apple/Outlook Calendar.
- **Responsive Layout**: adapts cleanly across mobile, tablet, and desktop screens.

---

## Architectural & Design Decisions

1. **Pessimistic Row Locking on `Charger` for Overlap Prevention**
   - `ReservationService.createReservation` acquires a `PESSIMISTIC_WRITE` lock on the target `Charger` row before checking `existsOverlappingActiveReservation` and saving.
   - *Why*: Checking-then-inserting without a lock is vulnerable to race conditions when two requests book the same slot concurrently. Locking the parent `Charger` row serializes concurrent bookings *per charger* (without blocking bookings on other chargers) and works identically on both **PostgreSQL** (production) and **H2** (automated tests), avoiding vendor-specific `btree_gist` DDL dependencies.

2. **UTC Storage & Boundary-Safe Grouping**
   - All timestamps are persisted and queried in **UTC** (`Instant`), while the frontend formats dates and times in the user's local timezone via `Intl.DateTimeFormat`.
   - Intervals returned by the Carbon Intensity API are filtered strictly by `from ∈ [dayStart, dayEnd)` so boundary slots (e.g. `23:30Z -> 00:00Z` of the previous day) never skew daily averages.

3. **JPA `Specification` Filtering Instead of Nullable JPQL Parameters**
   - `ReservationService.getReservations` builds dynamic predicates with `JpaSpecificationExecutor` rather than `:param IS NULL OR ...` in JPQL, preventing PostgreSQL parameter type-inference errors on nullable `UUID`/`Instant` filters.

4. **Soft Cancellation (`status = CANCELLED`)**
   - `DELETE /api/reservations/{id}` transitions `status` to `CANCELLED` and records `cancelledAt`. Overlap checks and default list/calendar views filter on `status = ACTIVE`, freeing the slot immediately while preserving booking history when the user toggles "Show cancelled".

5. **Spring Boot `RestClient` + `Clock` Injection**
   - Injecting `java.time.Clock` and an interface `CarbonIntensityClient` keeps time-sensitive window calculations and past-booking validations deterministic in unit tests.

---

## API Reference

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service health check |
| `GET` | `/api/energy/mix` | 3-day energy mix averages, cleanest day, and 30-min timeline slots |
| `GET` | `/api/energy/optimal-window?hours={1..6}` | Optimal contiguous charging window across forecasted days |
| `GET` | `/api/chargers` | List all available EV chargers |
| `GET` | `/api/reservations` | List reservations (`chargerId`, `from`, `to`, `includeCancelled`) |
| `POST` | `/api/reservations` | Create a new reservation (`201 Created` / `400` / `409`) |
| `DELETE` | `/api/reservations/{id}` | Cancel an existing reservation (`200 OK`) |

---

## Testing Strategy & Justification

### Backend Tests (`backend/src/test/`)
- **`EnergyMixServiceTest`**: Verifies the core domain math — clean fuel summation (`biomass`, `nuclear`, `hydro`, `wind`, `solar`), boundary-interval exclusion, cleanest-day selection, midnight-crossing sliding windows, strict interval contiguity across gaps, and fallback behavior under partial API responses.
- **`HttpCarbonIntensityClientTest`**: Uses `MockRestServiceServer` to verify parsing of short ISO timestamps (`2026-12-09T00:00Z`), day-chunk fallback when multi-day queries fail, and `ExternalApiUnavailableException` when upstream is unreachable without cache.
- **`ReservationIntegrationTest`** & **`EnergyControllerIntegrationTest`**: Full Spring Boot + MockMvc + H2 (`MODE=PostgreSQL`) integration tests verifying charger seeding, HTTP validation codes (`400`, `409`), conflict vs back-to-back touching slots, multi-charger concurrency, and slot release after cancellation.

### Frontend Tests (`frontend/src/test/`)
- **`App.test.tsx`** (Vitest + React Testing Library): Tests critical user journeys with mocked API responses — cleanest day highlighting, recalculating optimal window on duration selection, PL/EN translation & dark-mode toggling, displaying localized conflict errors on HTTP `409`, and cancelling reservations.
- **`export.test.ts`**: Validates UTF-8 BOM CSV escaping and RFC 5545 `.ics` calendar export formatting.

---

## Running Locally

### Prerequisites
- **Java 21** & Maven Wrapper (`./mvnw`)
- **Node.js 20+** & `npm`
- **Docker** (or local PostgreSQL 15+)

### 1. Start PostgreSQL
```bash
docker compose up -d
```

### 2. Run Backend
```bash
cd backend
./mvnw spring-boot:run
```
Backend starts on `http://localhost:8080` and seeds 4 sample chargers automatically.

Run backend tests (uses embedded H2 in PostgreSQL mode — no running DB required):
```bash
cd backend
./mvnw test
```

### 3. Run Frontend
```bash
cd frontend
npm install
npm run dev
```
Frontend starts on `http://localhost:5173` (with Vite proxy forwarding `/api/*` to `http://localhost:8080`).

Run frontend tests & build:
```bash
cd frontend
npm test
npm run build
```

---

## Cloud Deployment Guide

1. **PostgreSQL Database (Neon or Supabase)**:
   - Create a free PostgreSQL database and copy the JDBC URL, username, and password (`jdbc:postgresql://<host>:5432/<db>?sslmode=require`).
2. **Backend (Render / Fly.io)**:
   - Deploy `backend/` using `backend/Dockerfile`.
   - Set environment variables:
     - `SPRING_DATASOURCE_URL`
     - `SPRING_DATASOURCE_USERNAME`
     - `SPRING_DATASOURCE_PASSWORD`
     - `CORS_ALLOWED_ORIGINS=https://<your-frontend-domain>`
3. **Frontend (Vercel / Netlify)**:
   - Root directory: `frontend`
   - Build command: `npm run build`
   - Output directory: `dist`
   - Set `VITE_API_BASE_URL=https://<your-backend-domain>`
