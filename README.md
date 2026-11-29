# MarkIt

Attendance system (school, college, office) with QR and ID check-in. **Runs locally on your PC** — no hosting yet (see `docs/04 Decisions/ADR-004 Local only for now.md`).

## First-time setup
1. Install Node.js and MySQL. In MySQL Workbench create an empty database named `markit`.
2. In `apps/api`, copy `.env.example` to `.env` and put your MySQL password in `DATABASE_URL`.
3. Install packages (once each):
   ```powershell
   npm.cmd install
   npm.cmd --prefix apps/api install
   npm.cmd --prefix apps/web install
   ```
4. Create the tables and demo data:
   ```powershell
   cd apps/api
   npx.cmd prisma migrate dev
   cd ../..
   npm.cmd run seed
   ```

## Run it (every day)
From the repo root, one command starts the API (port 4000) and the web app (port 5173):
```powershell
npm.cmd run dev
```
Open http://localhost:5173.

> `npm.cmd` instead of `npm`: PowerShell may block `npm.ps1`. `npm.cmd` avoids that without changing any Windows setting.

## Demo mode (optional)
The app uses the real API. To show it with sample data kept in the browser, put `VITE_USE_MOCKS=true` in `apps/web/.env.development.local` and restart.

## Demo logins (from the seed, password `password123`)
| Role | Login |
|------|-------|
| Admin | `admin@markit.local` |
| Teacher (MANAGER) | `teacher@markit.local` |
| Student (MEMBER) | `BSCS-21-001` (roll number) |

The seed admin above is **not onboarded**: it shows the setup screens first (for testing onboarding).

## Test logins for hand testing (`npm run seed:testers`, password `password123`)
A separate organization, "MarkIt Test College", that is **already onboarded**, so the admin goes straight to the dashboard.
| Role | Login |
|------|-------|
| Admin | `test.admin@markit.local` |
| Teacher (MANAGER) | `test.teacher@markit.local` |
| Student (MEMBER) | `TEST-001` to `TEST-004` (in "Test Class"), `TEST-005` (in "Other Class") |

"Test Class" meets every day around the hour you ran the seed; run it again to move it to "now". Kiosk key (local only): `dk_test_gate_2026`.

There is no public signup: accounts are created by the seed, then by admins inside the app (see `docs/04 Decisions/ADR-005 No public signup.md`).

## Demo data and demo script
```powershell
npm.cmd run seed
npm.cmd run seed:testers
npm.cmd run seed:demo
```
`seed:demo` adds about 4 weeks of finished sessions to the two seed organizations, only on days that have none. `npm.cmd --prefix apps/api run seed:demo -- --reset` first deletes the sessions, attendance and scans of **those two organizations**.

Before recording: log in as `admin@markit.local` once and finish onboarding. Kiosk key for this organization (local only): `dk_demo_main_gate_2026`.

1. **Teacher** (`teacher@markit.local`): Today, Start "BSCS 5th – A".
2. **Student** (`BSCS-21-001`, phone or second window): My QR.
3. **Teacher**: scan the QR with the camera or a USB scanner.
4. **Kiosk**: open `/kiosk`, paste the key, scan another card, try Undo.
5. **Teacher**: End session; everyone else becomes Absent.
6. **Admin**: Dashboard, Reports, Register → Export Excel, Settings → Audit log.

## Checks
In `apps/api`: `npx.cmd tsc --noEmit`, `npx.cmd tsx src/lib/timing.test.ts`, `npx.cmd tsx scripts/scan-check.ts`. In `apps/web`: `npx.cmd tsc -b`.
