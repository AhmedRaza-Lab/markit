# API Endpoints (V1)

Base: `/api`. All routes except auth need a logged-in user. Roles are from [[Roles & Permissions]].

## Auth
- No public signup ([[ADR-005 No public signup]]): the first admin comes from `npm run seed`; admins add users via `POST /members`.
- `POST /auth/login` — { identifier (email or code), password }
- `POST /auth/logout`
- `GET  /auth/me`

## Organization (admin)
- `POST /orgs/current/onboarding` — first-login setup, once ({ type, name, department?, classes[], dayStart, lateAfterMinutes, workingDays[] }); creates the classes and sets `onboardedAt`. Replaces `POST /orgs` (no signup, see [[ADR-005 No public signup]])
- `GET/PATCH /orgs/current` — PATCH changes only { dayStart, lateAfterMinutes, workingDays } (Settings → Attendance rules)
- `GET /auth/me` also returns `org.onboarded`; an admin with `onboarded = false` is sent to `/onboarding`
- `GET/POST /groups`, `PATCH/DELETE /groups/:id`

## Members (admin)
- `GET /members?search=&groupId=&role=&page=`
- `GET /members/timings` — people with a custom timing; `GET /members/lookup?q=` — small search for the "Add custom timing" picker
- `PATCH /members/:id/timing` — { dayStart, lateAfterMinutes, workingDays }, each a value or `null` (= use the org's); same-org only, else 404 ([[ADR-006 Custom timing per person]])
- `POST /members` — add one ({ name, role, email?, code?, password, groupIds[] }; needs an email or a code; the admin sets the password, no OTP in V1)
- `PATCH /members/:id` — edit details / role / classes, or deactivate with `{ active: false }` (an admin cannot deactivate or demote themselves)
- `POST /members/:id/password` — { password } admin resets a member's password
- `POST /members/import` — { rows[], dryRun } the browser reads the .xlsx and sends the rows as JSON (max 500). `dryRun: true` = preview with per-row errors; `false` = saves the valid rows and skips the bad ones. Empty password = the ID code is the first password
- `GET /members/:id/qr` — personal QR for the ID card / kiosk: { name, code, orgName, svg }; the QR holds the member's `qrToken` (created on first request for people made before QR existed)

## Sessions (manager)
- `GET  /sessions?status=LIVE` — list; `GET /sessions/groups` — classes I may start
- `POST /sessions` — { groupId } → starts LIVE session (ADMIN, or MANAGER of that group; 409 if live)
- `GET  /sessions/:id/qr` — current rotating token + seconds left
- `GET  /sessions/:id/live` — SSE stream of check-ins
- `POST /sessions/:id/end`
- `POST /sessions/:id/manual` — { userId, status }

## Check-in
- `POST /checkins/scan` — { token } (member)
- `POST /checkins/code` — { classCode } (member)
- `POST /checkins/kiosk` — { code } (header `x-kiosk-key` = KIOSK_KEY; into the live session, else a daily gate session → ADR-009)
- Errors: expired 410, already marked 409, not in this class 403

## Dashboard & reports
- `GET /dashboard/today`
- `GET /reports/register?groupId=&month=` — rows × days
- `GET /reports/register.xlsx?groupId=&month=`
- `GET /me/attendance?month=` — member's own history

## Leave
- `POST /leaves`, `GET /leaves?status=`
- `POST /leaves/:id/approve`, `POST /leaves/:id/reject`

## Added in Week 4
- `GET /dashboard/today` — ADMIN org / MANAGER own classes: counts, rate, latest 20, live sessions. MEMBER: own status today + month summary
- `GET /me/attendance?month=2026-11` — own days + summary (any logged-in user)
- `GET /sessions?status=ENDED&groupId=&month=` — with per-session counts; `GET /sessions/:id` — one session with every member (ADMIN / MANAGER)
- `GET /reports/register?groupId=&month=` and `/reports/register.xlsx` — monthly register (ADMIN / MANAGER of that class)
- `POST /leaves` (MEMBER) — { type, fromDate, toDate, reason? }; `GET /leaves?mine=1` own; `GET /leaves?status=` review list (ADMIN / MANAGER); `GET /leaves/pending-count`; `POST /leaves/:id/approve|reject` (approve: ABSENT rows in the dates become LEAVE)
