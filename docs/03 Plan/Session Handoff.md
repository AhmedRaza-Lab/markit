# Session Handoff (temp)

Read this first when starting a new chat. Updated 2026-12-06. Overwrite it each session.

## Latest (2026-12-06): Design System v2
- Branch `design/dashboard-redesign`. Dashboard, sidebar and shared components rebuilt from the owner's new design; backend: roster, `/dashboard/trend`, `/leaves/:id/undo`.
- Read [[Dashboard Redesign Report]] and [[All Pages Redesign Report]] first; spec in [[06 Design System v2]].
- First pass committed (`5f7115e`); the all-pages pass is **not committed**. Waiting for the owner to review.

## Status (2026-11-29)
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
- Fixed 2026-12-13 on `fix/gaps-tests-speed`: auto-end of forgotten sessions, teacher can find any student, kiosk across midnight ([[ADR-020 Auto-end and midnight kiosk]]).
- The teacher's "today" list does not show yesterday's class that is still open just after midnight (the kiosk does).
- 3 old migrations use lowercase table names (`organization`, `user`, `session`, `department`). They only run on MySQL with `lower_case_table_names=1` (Windows default). Most Linux hosts use 0, so `prisma migrate deploy` fails there. Fix before hosting.
- Logout does not cancel the login token on the server (it ends when it expires). The login rate limit lives in memory and resets on restart.
- An imported student with no password gets their ID code as password. Ask them to change it.

## Safety
- Database backup from before the upgrade: `apps/api/backups/` (ignored by git).
- Never run `prisma migrate reset`.

## Working rules
- Keep replies short. Explain each new file in 2–3 lines. Follow Figma. Log feedback in [[Feedback Log]].
- After each task: tick [[Roadmap]], add a Dev Log note.

## Is it a finished product? (answer given 2026-11-29)
No. **V1 is feature-complete and works on this computer, but it isn't ready for real users yet.** It is good enough to demo. Committed as `90e0dfc` on `backend/scan-flow`.

### Done
- The V1 screens for admin, teacher, kiosk and student use the real database.
- The main flow works in the browser: scan, late, wrong class, kiosk undo, end session, leave and card reissue.
- Type checks, the web build and the scripted checks pass.

### Before calling V1 finished
| Item | Why it matters |
|---|---|
| Test camera scanning on a phone | QR check-in is the core feature, and no camera was tested |
| Test a real USB scanner | Codes were only typed into the field |
| Test printing, downloads, Excel import and onboarding screens | Not clicked through in the browser |
| Owner uses it with all roles | The walk-through may have missed problems; it already turned up four |
| Merge into `main` | The work is only on `backend/scan-flow`, and not pushed |

### Before real people use it
- **Hosting:** runs only on this PC ([[ADR-004 Local only for now]]), so phones can only reach it on the local network.
- **HTTPS and production setup:** needed for phone cameras and secure logins.
- **Backups:** nothing backs up the database automatically.
- **Passwords:** the test accounts and demo kiosk keys must not exist on a live system.
- **Security review:** none has been done.
- **Automated tests:** only timing and scanning have test scripts in the project.
- **Forgotten sessions:** they don't end on their own, and block the next session for that class.

### Left out of V1 on purpose
Notifications, offline scanning, rotating QR codes, check-out and working hours.

### Suggested next step: phone camera test
```powershell
npm.cmd run dev                           # terminal 1: keeps the API running
npm.cmd --prefix apps/web run dev:phone   # terminal 2: HTTPS for the phone
```
Open the `https://<laptop-ip>:<port>` address that terminal 2 prints on a phone on the same Wi-Fi, accept the certificate warning, log in as the test teacher and scan a student's My QR.
