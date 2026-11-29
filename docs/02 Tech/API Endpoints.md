# API Endpoints (V1)

Base: `/api`. All routes need a logged-in user (cookie) unless marked **device** or **none**. `orgId` and role always come from the server. Request and response types: `apps/web/src/api/contracts.ts`. Schema: [[Data Model]].

Roles: **A** = ADMIN, **T** = MANAGER (teacher; only their own classes), **M** = MEMBER.
Errors: `{ error, fields?: [{ field, message }] }`; a schedule conflict (409) also has `conflicts: string[]`. Lists marked *paged* return `{ items, page, pageSize, total }`.

## Auth and setup
| Route | Who | Does |
|---|---|---|
| `POST /auth/login` · `POST /auth/logout` · `GET /auth/me` | any | login by email or ID code; 5 wrong tries per minute |
| `GET /orgs/current` · `PATCH /orgs/current` | A | old attendance rules (also writes the default timing) |
| `POST /orgs/current/onboarding` | A | first setup, once: org, default timing, department, classes |
| `GET /org` · `PATCH /org` | A | name, time zone |

No public signup ([[ADR-005 No public signup]]).

## Departments and teachers
| Route | Who |
|---|---|
| `GET /departments` (A, T) · `POST /departments` · `PATCH /departments/:id` { name?, archived? } | A |
| `GET /teachers` — names for pickers | A, T |
| `GET /teachers/list?search&status&page` *paged* · `POST /teachers` { name, email?, code?, password, classIds } · `PATCH /teachers/:id` { name?, email?, code?, active?, classIds? } | A |

## Classes
| Route | Who |
|---|---|
| `GET /classes?search&departmentId&teacherId&status&attention&sort&page` *paged* · `GET /classes/:id` | A, T |
| `POST /classes` (a teacher becomes its teacher) · `PATCH /classes/:id` (incl. `rules`) | A, T |
| `POST /classes/:id/archive` { archived } | A |
| `GET/PATCH /classes/:id/enrollments` { add?, remove?, moveTo?, teachers? } | A, T |
| `GET/PUT /classes/:id/schedule` { slots, force } | A, T |
| `GET /classes/:id/sessions` | A, T |
| `GET /classes/:id/custom-timings` · `PUT/DELETE /classes/:id/custom-timings/:userId` | A, T |

## Timing
| Route | Who |
|---|---|
| `GET/PUT /timing/policies/:type/:id` (ORG, DEPARTMENT: admin; GROUP: own) | A, T |
| `GET /timing/inherited/:type/:id` · `GET /timing/effective?groupId&sessionId&userId&exclude` | A, T |

For `ORG` the id in the URL is ignored: it is always the caller's organization.

## Sessions and attendance
| Route | Who |
|---|---|
| `GET /sessions/today` (creates today's sessions from the schedule) · `GET /sessions/:id` | A, T |
| `POST /sessions` { groupId, sessionId?, scheduleSlotId?, override? } · `POST /sessions/:id/end` | A, T |
| `POST /sessions/:id/cancel` { reason } | A |
| `GET /attendance/sessions?from&to&departmentId&classId&teacherId&status&page` *paged* | A, T |
| `GET /attendance/records?sessionId` | A, T |
| `POST /attendance/records/:id/correct` { sessionId, userId, status, time?, reason } | A, T |
| `POST /attendance/records/bulk-correct` { items, status, reason } | A, T |

## Scanning and kiosk
| Route | Who | Does |
|---|---|---|
| `POST /scans` { token, byCode?, sessionId?, clientEventId, deviceKey? } | A, T or **device** | one answer: ACCEPTED, DUPLICATE, WRONG_CLASS, NO_SESSION, TOO_EARLY, CLOSED, UNKNOWN, REVOKED, INACTIVE. The same `clientEventId` returns the same answer |
| `POST /kiosk/undo` { scanEventId, undoToken, deviceKey } | **device** | undo within 10 s |
| `GET /devices/lookup?key=` | **none** (the key) | the kiosk's own name; 404 if not accepted |

## People
| Route | Who |
|---|---|
| `GET /students?search&classId&departmentId&status&card&customTiming&below75&sort&page` *paged* | A, T (own classes) |
| `POST /students` { name, code, email?, classIds, custom?, password? } · `PATCH /students/:id` (`custom: null` clears) | A |
| `POST /students/bulk` { ids, action, classId? } | A |
| `GET /students/:id/records?from&to` | A, T |
| `POST /members/import` { rows, dryRun } ([[ADR-007 Excel import in the browser]]) · `POST /members/:id/password` · `POST /members/:id/credential/reissue` | A |
| `GET /members/qr?ids=1,2` — cards to print | A, T |
| `GET /me/qr` · `GET /me/today` · `GET /me/records?from&to` | any (own data) |

## Dashboard, reports, devices, audit
| Route | Who |
|---|---|
| `GET /dashboard/v2` | A, T |
| `GET /reports/v2/:type` (overview, by-class, by-student, late, absent, leave) `?from&to&departmentId&classId&studentId&status&search` | A, T |
| `GET /reports/register-v2?classId&month` · `GET /reports/register.xlsx?classId&month` | A, T |
| `GET /devices` · `POST /devices` (key shown once) · `POST /devices/:id/revoke` | A |
| `GET /audit-log?from&to&actor&action&page` *paged* | A |

## Leave
| Route | Who |
|---|---|
| `POST /leaves` { type, fromDate, toDate, reason? } | M, T |
| `GET /leaves?mine=1` own · `GET /leaves?status=` review (A: students and teachers; T: own students) · `GET /leaves/pending-count` | |
| `POST /leaves/:id/approve` or `/reject` — approving turns Absent days into Leave | A, T |

## Removed 2026-11-29 (old flow, [[ADR-015 Staff scan student QR]])
`/checkins/*`, `/sessions/:id/qr`, `/sessions/:id/live`, `/sessions/:id/manual`, `/sessions/groups`, `/groups/*`, `/members` (list, add, edit, timings, lookup, single QR), `/dashboard/today`, `/me/attendance`, `/reports/register` (JSON).
