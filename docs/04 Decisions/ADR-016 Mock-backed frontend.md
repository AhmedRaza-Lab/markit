# ADR-016: Build the frontend on a mock layer behind typed contracts

**Date:** 2026-11-29 · **Status:** Accepted (owner)

## Decision
- The new scan-flow screens are built now, before the backend exists. They call `src/api/client.ts`.
- With `VITE_USE_MOCKS=true` a route that the mock server knows is answered from an in-browser store; every other route goes to the real API. With `false`, a mock-only route fails with "Not available until the backend is ready".
- All request / response types live in one file, `apps/web/src/api/contracts.ts`. The backend is built to the same shapes. Changing a shape means changing that file and [[API Endpoints]] / [[Data Model]] in the same step.
- The mock store is saved in `localStorage`, is rebuilt each day (so "today" always has classes), and shows a "Demo data" chip on screen.
- No new npm packages. The mock QR codes come from a small generator written for this (`mocks/qr.ts`).

## Why
- The backend for the new flow is a separate, later branch; the owner wants every flow clickable end to end now.
- One switch means each mocked domain can be turned off as the backend lands, with no screen changes.

## Consequences
- Demo numbers are sample data, never real: the chip says so, and mocks off shows no fake data.
- Mock timing rules (`mocks/timing.ts`) mirror [[Revised Flow Plan]] §4; the backend must give the same answers (`timing.check.ts` is the reference).
- A few screens keep the old real page when mocks are off (Students, Reports, Kiosk). Delete those when the backend is ready.
