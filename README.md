# MarkIt

An attendance system for schools, colleges and offices. Staff start a session, and people check in by **QR code** (phone camera or USB scanner) or by **ID**. There is a kiosk mode for gates, leave requests, reports and Excel export.

> **Status:** V1 works end to end on a local computer. It is not hosted yet (see `docs/04 Decisions/ADR-004 Local only for now.md`).

## Tech stack
| Part | Tools |
|------|-------|
| API (`apps/api`) | Node.js, Express, TypeScript, Prisma, MySQL, Zod |
| Web app (`apps/web`) | React, Vite, TypeScript, Tailwind |
| Docs (`docs/`) | Markdown notes (open the folder in Obsidian, or read on GitHub) |

Roles in code: `ADMIN`, `MANAGER`, `MEMBER` (shown as Admin, Teacher/Manager, Student/Employee).

## Project layout
```
markit/
├─ apps/
│  ├─ api/        Express API, Prisma schema, migrations and seed scripts
│  └─ web/        React web app
├─ docs/          Product scope, data model, API endpoints, roadmap, decisions (ADRs)
├─ CLAUDE.md      Rules for the AI coding assistant
└─ package.json   Root scripts: run API + web together, seed data
```
Good places to start reading: `docs/01 Product/MVP Scope.md`, `docs/02 Tech/Data Model.md`, `docs/02 Tech/API Endpoints.md`, `docs/03 Plan/Roadmap.md`.

## Setup on a new computer

### 1. Install the tools
- **Git**: https://git-scm.com
- **Node.js 20 or newer** (LTS): https://nodejs.org
- **MySQL 8** (Community Server + MySQL Workbench): https://dev.mysql.com/downloads/

### 2. Get the code
```powershell
git clone https://github.com/AhmedRaza-Lab/markit.git
cd markit
```

### 3. Create the database
In MySQL Workbench (or the MySQL shell) create an empty database:
```sql
CREATE DATABASE markit;
```

### 4. Add your settings file
Copy `apps/api/.env.example` to `apps/api/.env`:
```powershell
Copy-Item apps/api/.env.example apps/api/.env
```
Open `apps/api/.env` and set:
- `DATABASE_URL`: your MySQL user and password, e.g. `mysql://root:YOUR_PASSWORD@localhost:3306/markit`
- `JWT_SECRET` and `QR_SECRET`: any long random text (each person can use their own locally)

`.env` is ignored by git. **Never commit it.**

### 5. Install packages (once)
```powershell
npm.cmd install
npm.cmd --prefix apps/api install
npm.cmd --prefix apps/web install
```

### 6. Create the tables and demo data
```powershell
cd apps/api
npx.cmd prisma migrate dev
cd ../..
npm.cmd run seed
npm.cmd run seed:testers
```

### 7. Run it
From the repo root, one command starts the API (port 4000) and the web app (port 5173):
```powershell
npm.cmd run dev
```
Open http://localhost:5173.

> Why `npm.cmd` and not `npm`? PowerShell may block `npm.ps1`. `npm.cmd` avoids that without changing any Windows setting. On macOS/Linux just use `npm` and `npx`.

## Logins

### Demo logins (`npm run seed`, password `password123`)
| Role | Login |
|------|-------|
| Admin | `admin@markit.local` |
| Teacher (MANAGER) | `teacher@markit.local` |
| Student (MEMBER) | `BSCS-21-001` (roll number) |

This admin is **not onboarded**: it shows the setup screens first (for testing onboarding).

### Test logins (`npm run seed:testers`, password `password123`)
A separate organization, "MarkIt Test College", that is **already onboarded**, so the admin goes straight to the dashboard.
| Role | Login |
|------|-------|
| Admin | `test.admin@markit.local` |
| Teacher (MANAGER) | `test.teacher@markit.local` |
| Student (MEMBER) | `TEST-001` to `TEST-004` (in "Test Class"), `TEST-005` (in "Other Class") |

"Test Class" meets every day around the hour you ran the seed; run it again to move it to "now". Kiosk key (local only): `dk_test_gate_2026`.

There is no public signup: accounts are created by the seed, then by admins inside the app (see `docs/04 Decisions/ADR-005 No public signup.md`).

> These are local test accounts only. They must never exist on a live system.

## Demo data and demo script
```powershell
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

### Demo mode without the API (optional)
To show the web app with sample data kept in the browser, put `VITE_USE_MOCKS=true` in `apps/web/.env.development.local` and restart.

### Testing the camera on a phone
Phone cameras need HTTPS. Run `npm.cmd --prefix apps/web run dev:phone` and open the shown address on a phone on the same Wi-Fi (see `docs/04 Decisions/ADR-008 HTTPS for phone camera.md`).

## Checks (run before every push)
```powershell
cd apps/api
npx.cmd tsc --noEmit
npx.cmd tsx src/lib/timing.test.ts
npx.cmd tsx scripts/scan-check.ts
cd ../web
npx.cmd tsc -b
```

## Working together
1. **Never push straight to `main`.** Update first, then make a branch for each task:
   ```powershell
   git checkout main
   git pull
   git checkout -b feature/short-name
   ```
2. Commit small steps with clear messages. Run the checks above.
3. Push the branch and open a **Pull Request** on GitHub. Another team member reviews it, then it is merged into `main`.
4. After a merge, everyone runs `git pull` on `main`. If someone changed `apps/api/prisma/schema.prisma`, also run `npx.cmd prisma migrate dev` in `apps/api` (and `npm.cmd install` if `package.json` changed).

Rules:
- Never commit `.env` files or `apps/api/backups/`.
- Never run `prisma migrate reset` on a database that has data you need.
- Only one person changes the database schema at a time; tell the team in advance.
- Important technical decisions go in `docs/04 Decisions/` as a new ADR. Finished tasks are ticked in `docs/03 Plan/Roadmap.md`.
