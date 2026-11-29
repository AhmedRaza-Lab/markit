# Session Handoff (temp)

Read this first when starting a new chat. Updated 2026-11-29. Overwrite it each session.

## Status
- **V1 works end to end on the real backend** ([[Backend Plan]] steps 1–14 done). Branch `backend/scan-flow`, **not committed** (it also carries the earlier frontend rework and polish).
- Checks pass: `npx tsc --noEmit` (api), `npx tsc -b` (web), `npx tsx src/lib/timing.test.ts`, `npx tsx scripts/scan-check.ts`.

## Run it
- Root: `npm.cmd run dev` (API 4000, web 5173). Logins and kiosk keys: `README.md`.
- `npm.cmd run seed:testers` moves "Test Class" to the current hour, so scanning can be tried any time.

## Next (owner)
1. Review, then commit.
2. Hand tests: phone camera (`npm.cmd --prefix apps/web run dev:phone`), USB scanner, print buttons, CSV / Excel downloads, Excel import file picker, onboarding screens ([[Pending Tests]]).
3. Figma frames for the new screens ([[Figma Gap List]]); demo video.

## Known limits
- No auto-end of sessions (dashboard shows "still open"; a class cannot start while an old session is live).
- A teacher cannot find students outside their own classes to add them; an admin can.
- Sessions with a start near midnight are not handled across days.

## Safety
- Database backup from before the upgrade: `apps/api/backups/` (ignored by git).
- Never run `prisma migrate reset`.

## Working rules
- Keep replies short. Explain each new file in 2–3 lines. Follow Figma. Log feedback in [[Feedback Log]].
- After each task: tick [[Roadmap]], add a Dev Log note.
