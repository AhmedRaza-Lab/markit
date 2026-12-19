# Roadmap (V1 — 4 weeks)

## Week 1 — Foundation
Auth slice first (stop and test after each step):
- [x] 1. Figma `Auth` page: Login (default, error, loading). Signup frames removed → [[ADR-005 No public signup]]
- [x] 2. `apps/api` + Prisma (Organization + User only) + local MySQL `markit` + `GET /api/health`
- [x] 3. Auth API: login, logout, `/me` (signup built, then removed — see ADR-005)
- [x] 4. Web: Login page, "Logged in as …" page (Signup page removed)
- [x] 5. Local-only + no signup change ([[ADR-004 Local only for now]]): seed script (org, admin, teacher, 10 students), root `npm run dev`, README

Then (stop + test after each):
- [x] 1. Schema: add Group, Membership, Session, Attendance, LeaveRequest + enums from [[Data Model]]; nullable `dayStart`, `lateAfterMinutes`, `workingDays` on User ([[ADR-006 Custom timing per person]]); `onboardedAt DateTime?` on Organization. Test: `prisma migrate dev` runs; Prisma Studio shows new tables/columns
- [x] 2. Seed classes: idempotent per part (org, users, groups). Groups "BSCS 5th – A" (students 1–5) and "– B" (6–10), teacher `isManager` in both, one student with custom timing, org left not-onboarded. Test: run seed twice → no duplicates
- [x] 3. Role middleware: `middleware/roles.ts` `requireRole(...roles)` after `requireAuth`; first use on `GET /api/orgs/current`. Test: admin 200, student 403, no cookie 401
- [x] 4. Sidebar layout: React Router, `AppLayout` + `Sidebar` from Figma components, menu filtered by role, placeholder pages, mobile collapse. Test: admin/teacher/student see different menus

## Week 2 — Members & setup
- [x] 5. Onboarding: `/auth/me` returns `org.onboarded`; admin with `onboardedAt = null` goes to `/onboarding`. Step 1 use case, step 2 details (name, departments, classes, start time, late after) → `POST /api/orgs/current/onboarding` (Zod) → dashboard. Update API doc (replaces `POST /orgs`). Test: finish once; re-login skips it
- [x] 6. Settings: Attendance rules — `PATCH /api/orgs/current` (dayStart, lateAfterMinutes, workingDays). Test: change, reload, value stays; bad time → 400
- [x] 7. Settings: Custom timings — list/add/edit/clear via `PATCH /api/members/:id/timing` (null = use org); same-org users only. Test: set/clear; other org's id → 404
- [x] 8. Groups CRUD: list/add/rename/delete classes
- [x] 9. Members list: `GET /api/members?search=&groupId=&role=&page=`, table page
- [x] 10. Add member + edit/deactivate/reset password (admin sets password; no OTP in V1)
- [x] 11. Excel import: `POST /api/members/import`, preview + error rows
- [x] 12. Personal QR: `GET /api/members/:id/qr`, download/print

## Week 3 — Check-in (core) ✅ done 2026-11-25
- [x] 13. Timing rules: `lib/timing.ts` `effectiveTiming(user, org)` + `checkinStatus(time, startsAt, timing)` → PRESENT / LATE; non-working day → PRESENT. Test: `tsx` script, 4 cases
- [x] 14. Session API: `POST /sessions {groupId}` (ADMIN, or MANAGER with `isManager` in that group), 6-char class code, one LIVE per group (409); `POST /sessions/:id/end`; `GET /sessions?status=LIVE`. Test: curl start/end, student 403, second start 409
- [x] 15. Rotating QR: `GET /sessions/:id/qr` → `HMAC(sessionId + window, QR_SECRET)` + secondsLeft (`QR_SECRET` in `.env` / `.env.example`). Test: two calls 30 s apart give different tokens
- [x] 16. Teacher live page (web): Check-in menu → pick class → Start → big refreshing QR, class code, countdown, End button. Test in browser as teacher
- [x] 17. Check-in API: `POST /checkins/scan {token}`, `POST /checkins/code {classCode}` (MEMBER). Errors: expired 410, already marked 409, not in this class 403. Test: curl each case
- [x] 18. Live list (SSE): `GET /sessions/:id/live`, list + counts on teacher page, `POST /sessions/:id/manual {userId, status}`. Test: teacher page + student check-in in a second browser
- [x] 19. Member scan page: `html5-qrcode` + class-code fallback + result screens (success, expired, already marked, wrong class). Test on laptop camera at localhost, then phone (`@vitejs/plugin-basic-ssl` + `vite --host` → ADR-008)
- [x] 20. Kiosk page: `POST /checkins/kiosk {code}` with `KIOSK_KEY` header; marks into the member's LIVE session, else a daily "gate" session per group
- [x] 21. Auto-absent on end: in the end-session transaction, members without a row get ABSENT (LEAVE if approved leave covers today); skip non-working days. Test: check in 2 of 5, end → 3 ABSENT rows
- Decided: who may start a session = ADMIN any class, MANAGER only where `isManager`

## Week 4 — Admin value + ship ✅ built 2026-11-25 (demo video still to record)
- [x] 22. Pending tests note: [[Pending Tests]] (camera on laptop/phone, Excel picker, QR print, sidebar on phone)
- [x] 23. Dashboard API: `GET /api/dashboard/today` (counts, rate, latest 20 check-ins, live sessions). ADMIN = org, MANAGER = own classes, MEMBER = own status. Test: curl as each role
- [x] 24. Dashboard page: `Home.tsx` with StatCards, today table, live sessions; member sees own status + month %. Test: check in a student, reload
- [x] 25. My attendance (member): `GET /api/me/attendance?month=` + Attendance page (month picker, days with badge, month %). Test as `BSCS-21-001`
- [x] 26. Past sessions (teacher/admin): `GET /api/sessions?status=ENDED&groupId=&month=` + Attendance page, fix a status with `/sessions/:id/manual`. Test: ABSENT → PRESENT
- [x] 27. Monthly register API: `GET /api/reports/register?groupId=&month=` (members × days, %, `short` if < 75%, uses working days). Test: curl, check one % by hand
- [x] 28. Reports page: class + month pickers, register table, Short badge, sticky name column
- [x] 29. Excel export: `GET /api/reports/register.xlsx` (`exceljs`) + Export button. Test: opens in Excel, numbers match
- [x] 30. Leave apply (member): `POST /api/leaves`, `GET /api/leaves?mine=1`, Leave page form + my requests (no file attachment in V1). Test: apply → PENDING; to before from → 400
- [x] 31. Leave review: `GET /api/leaves?status=`, `POST /leaves/:id/approve|reject` (MANAGER only own classes); approve turns ABSENT in range into LEAVE; sidebar pending badge. Test: approve → register shows LEAVE
- [x] 32. Demo prep: `npm run seed:demo` (one month of history), README demo script
- [ ] Record demo video for Upwork (from localhost) — owner does this

## Design polish — branch `design/ui-polish` (started 2026-11-28)
Frontend look only, built to [[02 Screens]] and the Figma frames. **No commits until the owner says** ([[Feedback Log]]). Each step: build, type-check, then stop and show how to test.
Every step uses the **frontend-design skill** (Swiss anchor inside the Figma tokens; content discipline; see [[03 Components]] → "Visual direction") and ends with the skill's "Before shipping" check.
- [x] P1. UI kit: Figma tokens in `index.css` (status, leave, surface, borders) + shared components (Button variants, StatusBadge with icon and border, Avatar, StatCard, PageHeader, Tabs, Card, EmptyState, ErrorCard, Skeleton, Toast, Modal). Test: a temporary `/ui-kit` page shows every component and state
- [x] P2. Layout: Sidebar to match Figma (org card with member count, role labels, red leave badge, user card with role); member bottom tab bar on phones ([[ADR-013 Member bottom tab bar]]). Test: each role at desktop and 390 px
- [x] P3. Dashboard (S4): header, stat cards (lead rate card), Live now, today table with tabs and avatars. Week chart, By class, the Absent tab and "vs yesterday" wait for API D4. They are **left out** rather than shown as placeholders (frontend-design content rule)
- [x] P4. Live session + Roster (S6): QR card per Figma, progress card, Checked in / Not yet tabs, Roster tab with Mark all present, P/L/A/Lv control, save bar with counts, confirmation, unsaved-changes warning ([[ADR-011 Roster mark all present]]). Save uses the existing `/manual` per changed row until D1 exists
- [x] P5. Member check-in (S7): dark scan screen, bottom sheet code entry, Success / Expired / Already / Wrong class / Camera blocked
- [x] P6. Member Home, History, Profile (S5, S15, S20). Personal QR on Home waits for D8
- [x] P7. Members, drawer, bulk upload, QR card (S9–S12)
- [x] P8. Reports (S16): filters, stat cards from the register, register grid per Figma
- [x] P9. Leave review + apply (S17, S18)
- [x] P10. Kiosk (S8): top bar, numpad, full-panel results. Undo button waits for D3
- [x] P11. Settings, Onboarding, Login (S19, S2, S3, S1)
- [x] P12. System pages + an empty / loading / error pass on every page (S21, [[05 Checklist]])

Later, a separate backend branch: D1, D3 + D18 (AuditLog), D19, D4–D17 from [[04 Data Model]].

## Scan flow rework (branch plan → backend/scan-flow → feature/scan-flow-web)
Staff scan the member's QR; layered timing; departments, schedules, devices. Plan: [[Revised Flow Plan]] §10. Decision: [[ADR-015 Staff scan student QR]]. Docs first, then Figma, then code (B7).
- [x] 1. Owner answers B1–B8; ADR-015 accepted
- [x] 2. Commit the polish work on `design/ui-polish` (`8b0b6ca`)
- [x] 3. Update docs: MVP Scope, User Flows, Roles, Data Model, API Endpoints, design spec, ADR-013, Figma Gap List (2026-11-29)
- [ ] 4. Figma: new frames (My QR, Scanner, Kiosk scanner, Classes detail, Devices), mark old ones
- [x] 5. Schema migration 1: Department, Enrollment (from Membership), Credential (from qrToken), Organization.timezone
- [x] 6. Schema migration 2: TimingPolicy, ScheduleSlot, Session fields, ScanEvent, Device, AuditLog, Attendance source / updatedById / note
- [x] 7. API: `POST /scans` + timing resolver + session resolver + edge cases
- [x] 8. API: credentials (my QR, reissue, bulk), devices, schedules, timing policies, audit log
- [x] 9. Web: student My QR + Print card + new tab bar; remove self-scan
- [x] 10. Web: teacher Scanner tab (camera + USB) + Today from the schedule
- [x] 11. Web: kiosk scanner + device setup + Undo
- [x] 12. Web: Classes page (Enrolled / Schedule / Timing), Devices, Audit log, Reissue
- [x] 13. Seeds: departments, schedules, credentials, a test device; tests for timing rules and edge cases
- [ ] 14. Hand tests (phone camera, USB scanner, kiosk), then the owner says merge to `main`

## Frontend rework (mock-backed), branch `feature/frontend-rework` (2026-11-29)
Status and checks: [[Frontend Rework Status]]. Decision: [[ADR-016 Mock-backed frontend]]. Not committed.
- [x] F1 contracts, mock layer, hooks, Demo data chip, timing check script
- [x] F2 shared components
- [x] F3 routes and menu
- [x] F4 student Home, My QR, History, Profile link
- [x] F5 Classes, Class detail (8 tabs), slim Settings, Departments
- [x] F6 Today, Scanner, Roster, Kiosk scanner-first with Undo
- [x] F7 Attendance records and corrections
- [x] F8 Students page
- [x] F9 Reports (7 types, CSV, print)
- [x] F10 Admin and teacher dashboards
- [x] F11 Devices and Audit log
- [ ] F12 polish: keyboard and screen-reader pass, design critique per screen, phone camera test
  - [x] Page-by-page cleanup with `/impeccable` (2026-11-29): Dashboard, Classes, Students, QR check-in, Attendance, Leave, Reports, Settings, student Home, My QR, History. See the Dev Log.
  - [x] Teachers page (2026-11-29, Backend Plan §6.1)
  - [ ] Keyboard and screen-reader pass, phone camera test
- [x] F13 docs (this pass)
- [ ] Owner review, then the owner commits

## Backend for the scan flow, branch `backend/scan-flow` (2026-11-29)
Plan and checks: [[Backend Plan]]. Decisions: [[ADR-017 Schema v2]], [[ADR-018 Card tokens and device keys]]. Not committed.
- [x] B1 schema v2 (2 migrations, old data kept) and server libraries
- [x] B2 all routes (org, departments, teachers, classes, timing, sessions, records, students, scans, kiosk, devices, audit, dashboard, reports, leave)
- [x] B3 Teachers page, mocks off, legacy pages and old routes removed, small gaps
- [x] B4 seeds, `scan-check.ts`, browser walk-through, docs
- [ ] Owner hand tests: phone camera, USB scanner, printing and downloads ([[Pending Tests]])
- [ ] Owner commits

## Parked
- Deploy / hosting: decide when needed ([[ADR-004 Local only for now]]). Candidate: Hostinger Business. Notes for that ADR: a 120 s request limit (change the SSE live list to polling), Express serves the built React app, SSL is needed for the phone camera ([[Feedback Log]] 2026-11-28)
- Hand tests not done yet: [[Pending Tests]]
- Phone camera scan needs HTTPS or localhost, see [[ADR-008 HTTPS for phone camera]]

## ✅ Done
(move items here)

## Design System v2 (dashboard redesign), branch `design/dashboard-redesign` (2026-12-06)
Spec: [[06 Design System v2]]. Report: [[Dashboard Redesign Report]]. Decision: [[ADR-019 Design System v2]]. Not committed.
- [x] D1 Design system document from the exported design
- [x] D2 Tokens and shared components (Card, Button, StatusBadge, Avatar, PageHeader restyled; new `components/ds/`)
- [x] D3 Sidebar nav, phone top bar and staff dashboard rebuilt on real data
- [x] D4 Backend: today's roster, `GET /dashboard/trend`, `POST /leaves/:id/undo`
- [x] D5 Apply v2 to the remaining pages, 5 batches, tested ([[All Pages Redesign Report]])
- [ ] Owner review, then the owner commits

## Gaps, tests and speed, branch `fix/gaps-tests-speed` (2026-12-13)
Decision: [[ADR-020 Auto-end and midnight kiosk]]. Notes: Dev Log 2026-12-13.
- [x] G1 Forgotten sessions end by themselves 15 min after the scan window closes (audit line "Session ended by itself")
- [x] G2 A teacher can find any student (name and ID only) to add to a class: `GET /students/pick`
- [x] G3 Kiosk works for a class that starts just after midnight, and for one still open just after midnight
- [x] G4 Safety: production refuses example secrets, login inputs capped, same timing for unknown users, safety headers
- [x] T1 API tests: `npm.cmd test` in `apps/api` (24 tests, its own throwaway org)
- [x] P1 Slow spots: reports, students, classes, dashboard; measured with `scripts/perf-check.ts` (1,500 students, 102,400 marks)
- [x] P2 Web loads each page on its own; camera and Excel code load only when used (first load 1,068 kB → 277 kB)
- [x] R1 Reports overview redesign (summary with status split, needs attention, classes on a rate scale, weekly line)
- [x] D1 Design System v3 from the logo: tokens, Lexend headings, one badge look, used on every page ([[ADR-021 Brand from the logo]])
- [x] D2 Frontend pass: keyboard-reachable table rows, one rate badge, page-shaped loading, sign-in offline error, stronger green for white text
- [x] D3 Every Reports tab redesigned like the Overview: summary band, action-first lists, register week lines and daily %
- [ ] Fix the 3 old migrations that use lowercase table names before hosting on Linux (see Dev Log)
- [ ] Owner hand tests: phone camera, USB scanner, printing and downloads, the new Reports overview and the new colours on every page in a browser
- [ ] Update the Figma file to the v3 colours and fonts
- [ ] Owner review, then the owner merges

## Full app walk-through fixes, on `main` (2026-12-19)
Notes: Dev Log 2026-12-19.
- [x] W1 Kiosk keypad has an ABC page (A–Z and "-"), so IDs like TEST-004 can be typed on a touch-only kiosk
- [x] W2 Exit kiosk asks for the device key, so a student at the gate can't close it
- [x] W3 Dashboard "Not yet" says "No class started yet" / "of N in started classes" instead of "of 0 expected"
- [x] W4 Reports summary band: stat labels wrap instead of being cut off; band stacks below 1280 px
