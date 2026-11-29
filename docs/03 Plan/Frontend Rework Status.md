# Frontend Rework Status

Updated 2026-11-29, branch `backend/scan-flow`. **Nothing is committed.** Flow: [[Revised Flow Plan]], [[ADR-015 Staff scan student QR]]. Backend: [[Backend Plan]].

## Now
- Every screen uses the **real API**. `apps/web/.env.development` has `VITE_USE_MOCKS=false`.
- Demo mode still works: put `VITE_USE_MOCKS=true` in `apps/web/.env.development.local` and restart. Sample data then lives in the browser and the **Demo data** chip appears ([[ADR-016 Mock-backed frontend]]).
- New: Teachers page, teacher "My leave", Excel import and password reset on Students, register "Export Excel".
- Removed: old Members and Reports pages, the member drawer, the old QR card dialog, the shared kiosk key.

## Not checked or not done
- Keyboard-only walk-through and screen-reader pass.
- Real camera scanning on a phone (needs HTTPS: `npm run dev:phone`) and a real USB scanner.
- Excel import into a class matches student IDs only.
- A teacher's "Add students" search finds only students already in one of their classes (same as the demo layer).
- Figma frames for the new screens are not drawn ([[Figma Gap List]] → "Frames to draw from code").
