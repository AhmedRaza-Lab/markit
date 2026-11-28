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
| Student (MEMBER) | `TEST-001` (also `TEST-002`, `TEST-003`) |

All three are in "Test Class". Safe to run again: it only creates what is missing.

There is no public signup: accounts are created by the seed, then by admins inside the app (see `docs/04 Decisions/ADR-005 No public signup.md`).

## Demo data and demo script
```powershell
npm.cmd run seed:demo
```
Adds about a month of finished sessions for both classes plus 3 leave requests (needs `npm run seed` first). To replace old data: `npm.cmd --prefix apps/api run seed:demo -- --reset` (this deletes all sessions, attendance and leave requests).

Before recording: log in as `admin@markit.local` once and finish onboarding.

1. **Teacher** (`teacher@markit.local`): Check-in, pick "BSCS 5th – A", Start. Show the QR, class code and countdown.
2. **Student**: on a phone or second window log in as `BSCS-21-001`, Check-in, scan (or type the class code). Show the green result.
3. **Kiosk**: open `/kiosk`, enter the KIOSK_KEY once, type `BSCS-21-002`.
4. Back on the teacher page: the live list updated by itself. Press **End session**: the rest become Absent.
5. **Admin**: Dashboard (numbers for today, latest check-ins), Leave requests (approve the pending one), Reports (pick a class), **Export Excel**.
