# Backend Plan: make every MarkIt screen real

Written 2026-11-29. Goal: **finish V1 today**. Every screen that now answers from demo data (`VITE_USE_MOCKS=true`) must work against the real Express + Prisma + MySQL API, and the remaining frontend gaps must be closed, so the app runs with `VITE_USE_MOCKS=false` and nothing says "Not available until the backend is ready".

Read with: [[Revised Flow Plan]] (§4 timing, §6 schema, §7 edge cases), [[ADR-015 Staff scan student QR]], [[ADR-016 Mock-backed frontend]], [[ADR-010 Attendance percentage]], [[ADR-014 Kiosk undo and audit log]], [[Frontend Rework Status]], [[API Endpoints]], [[Data Model]].

**The contract is already written.** `apps/web/src/api/contracts.ts` holds every request and response type, and `apps/web/src/mocks/handlers.ts` is a working reference implementation of every route (same paths, same shapes, same rules). The backend's job is to reproduce those handlers on MySQL. When this plan and the mock disagree on a detail, **the mock's behaviour wins** (the screens were built and checked against it), unless the mock is marked "demo only".

---

## 0. Rules for whoever builds this

- Follow `CLAUDE.md`: Express + TypeScript + Prisma + MySQL + Zod. Validate **every** body and query with Zod. **Never trust the client for `role` or `orgId`**: take both from `req.user` (set by `requireAuth`). Every query filters by `orgId`.
- Roles in code are only `ADMIN`, `MANAGER`, `MEMBER`.
- Keep code simple and readable; explain each new file in 2–3 lines at its top (the owner is learning).
- Git: work on a new branch `backend/scan-flow` cut from the current branch (`1.optimize-the-frontend-with-impeccable`, which carries the uncommitted frontend work). **Do not commit** until the owner says so ([[Git Workflow]]). Never commit `.env`.
- No V2 features: no rotating QR, no offline replay, no nightly job, no check-out/hours, no campus UI, no notifications, no GPS ([[MVP Scope]]).
- Errors: throw `AppError(status, message, fields?)` from `lib/errors.ts`; the web shows `message` and puts `fields` under the form inputs. Field errors are what `ApiError.fields` reads on the web.
- All new routes mount under `/api` exactly at the paths the web calls (see §4). The web's `api()` prefixes `/api`.
- After finishing: tick [[Roadmap]], add a note to `Dev Log/<today>.md`, write ADR-017 (schema v2) and ADR-018 (credential + device keys), update [[API Endpoints]] and [[Data Model]].

## 1. Where we are

| Part | State |
|---|---|
| Frontend | All V1 screens built and polished (2026-11-29). 51 routes answered by the in-browser mock. Leave, login, onboarding, old Members page and old Reports page already use the real API. |
| Database | 9 tables from the old flow: Organization, User, Group, Membership, Session (LIVE/ENDED, `classCode`), Attendance (method QR/CODE/KIOSK/MANUAL), LeaveRequest. No Department, Enrollment role, Credential, TimingPolicy, ScheduleSlot, Device, ScanEvent, AuditLog, timezone. |
| API | 38 routes: auth, orgs/current (+onboarding), members (CRUD, import, QR, password, timing), groups CRUD, sessions (old rotating-QR flow), checkins (student scan / code / shared `KIOSK_KEY` kiosk), dashboard/today, me/attendance, reports/register(.xlsx), leaves. |
| Timing | `lib/timing.ts` knows only org `dayStart` + `lateAfterMinutes` + person override. The new layered rules live in `apps/web/src/mocks/timing.ts` (11 passing cases in `timing.check.ts`). |

## 2. Database: schema v2 (Prisma)

Two migrations, both with `npx prisma migrate dev --name <name>`. Write a **data migration** inside each (SQL in the migration file, or a one-off `prisma/migrate-data.ts` run once) so the owner's existing rows survive. IDs stay `Int` (BigInt is overkill for V1 and would change every type).

### Migration 1 `scan_flow_people`

```prisma
model Organization {
  // existing fields stay; ADD:
  timezone    String   @default("Asia/Karachi")
  departments Department[]
  // dayStart / lateAfterMinutes / workingDays: KEEP for now (onboarding writes them); also copied into TimingPolicy ORG (see data step)
}

model Department {
  id         Int       @id @default(autoincrement())
  orgId      Int
  name       String
  archivedAt DateTime?
  createdAt  DateTime  @default(now())
  org        Organization @relation(fields: [orgId], references: [id])
  groups     Group[]
  @@unique([orgId, name])
}

model Group {            // keep the model name Group (the table is "Group"); the API calls it "class"
  // existing: id, orgId, name, department (String?) -> REMOVE after data copy
  departmentId Int?
  parentId     Int?      // sections: "BSCS 5th" -> "Section A"
  code         String?   // display label like DS-204, NOT a secret (ADR-012)
  room         String?
  archivedAt   DateTime?
  rules        Json?     // { kiosk, reasonRequired, markAll, minPct }  (ClassRules)
  department   Department? @relation(fields: [departmentId], references: [id])
  parent       Group?    @relation("Sections", fields: [parentId], references: [id])
  sections     Group[]   @relation("Sections")
  enrollments  Enrollment[]
  slots        ScheduleSlot[]
  @@unique([orgId, name])
  @@index([orgId, departmentId])
}

enum EnrollRole { MEMBER MANAGER }
model Enrollment {       // replaces Membership
  userId    Int
  groupId   Int
  role      EnrollRole @default(MEMBER)
  active    Boolean    @default(true)
  validFrom DateTime?  @db.Date
  validTo   DateTime?  @db.Date
  createdAt DateTime   @default(now())
  user      User  @relation(fields: [userId], references: [id])
  group     Group @relation(fields: [groupId], references: [id])
  @@id([userId, groupId])
  @@index([groupId, role, active])
}

enum CredentialType { QR_STATIC }
model Credential {       // replaces User.qrToken
  id        Int       @id @default(autoincrement())
  orgId     Int
  userId    Int
  type      CredentialType @default(QR_STATIC)
  tokenHash String    @unique   // sha256(token); the plain token is never stored
  tokenHint String              // last 4 chars, for support screens
  version   Int       @default(1)
  issuedAt  DateTime  @default(now())
  revokedAt DateTime?
  user      User @relation(fields: [userId], references: [id])
  @@index([userId, revokedAt])
}
```

**Plain token storage problem:** My QR must show the QR again every time, so the server must be able to rebuild the token. Choice (put it in ADR-018): the token is **derived**, not random: `token = "mk1." + base32(HMAC_SHA256(QR_SECRET, `${orgId}.${userId}.${version}`)).slice(0, 20)`. The DB stores only `tokenHash = sha256(token)` for the lookup; `GET /me/qr` and card printing re-derive it from (org, user, version). Reissue = bump `version` → old token's hash no longer matches an active row → `REVOKED`. Keep the revoked rows (do not delete) so an old card answers "Card replaced" instead of "Unknown".

Data step (migration 1):
1. `INSERT Department (orgId, name)` for each distinct non-empty `Group.department` per org; set `Group.departmentId`. Then drop `Group.department`.
2. `INSERT Enrollment (userId, groupId, role)` from Membership (`isManager` → `MANAGER`). Drop Membership.
3. For every user: create `Credential` version 1 with the derived token's hash. Drop `User.qrToken` (old printed cards stop working; that is accepted, the flow changed).
4. `Organization.timezone = 'Asia/Karachi'`.
5. Fill `Group.rules` with `{ "kiosk": true, "reasonRequired": true, "markAll": true, "minPct": 75 }`.

### Migration 2 `scan_flow_attendance`

```prisma
enum ScopeType { ORG DEPARTMENT GROUP SCHEDULE SESSION PERSON }
enum AfterCutoff { LATE ABSENT }
model TimingPolicy {
  id                Int        @id @default(autoincrement())
  orgId             Int
  scopeType         ScopeType
  scopeId           Int        // org id / department id / group id / slot id / session id / user id
  groupId           Int?       // only for PERSON: custom timing inside ONE class (CustomTimingsTab); null = all classes (StudentDrawer)
  startTime         String?    // "09:00"
  endTime           String?
  opensBeforeMin    Int?
  graceMin          Int?
  lateCutoffMin     Int?
  afterCutoff       AfterCutoff?
  closesAfterEndMin Int?
  workingDays       String?    // "MON,TUE,WED"
  updatedAt         DateTime   @updatedAt
  @@unique([scopeType, scopeId, groupId])
  @@index([orgId])
}

model ScheduleSlot {
  id        Int       @id @default(autoincrement())
  orgId     Int
  groupId   Int
  weekday   Int       // 1 = Monday ... 7 = Sunday (web uses 1..7)
  startTime String
  endTime   String
  room      String?
  validFrom DateTime? @db.Date
  validTo   DateTime? @db.Date
  group     Group     @relation(fields: [groupId], references: [id])
  sessions  Session[]
  @@index([orgId, weekday])
  @@index([groupId])
}

enum SessionStatus { SCHEDULED LIVE ENDED CANCELLED }   // add SCHEDULED + CANCELLED
model Session {
  // existing: id, groupId, startedById (make it Int?), startsAt, endsAt (make it required), status, isGate
  orgId          Int
  scheduleSlotId Int?
  date           DateTime  @db.Date        // local date in the org timezone
  timingOverride Json?                     // StartSessionInput.override (TimingFields) -> or a SESSION TimingPolicy row; pick ONE (recommended: TimingPolicy SESSION)
  cancelReason   String?
  endedAt        DateTime?
  // REMOVE classCode (old rotating class QR, ADR-015) after the old routes are deleted
  slot           ScheduleSlot? @relation(fields: [scheduleSlotId], references: [id])
  scanEvents     ScanEvent[]
  @@unique([groupId, scheduleSlotId, date])
  @@index([orgId, status, startsAt])
  @@index([groupId, startsAt])
}

enum AttendanceSource { QR_SCAN KIOSK MANUAL AUTO_ABSENT LEAVE }   // = web `Method`
model Attendance {
  // existing: id, sessionId, userId, status, checkedInAt
  // REPLACE `method AttendanceMethod` with:
  source       AttendanceSource
  lateByMin    Int?
  markedById   Int?        // user who scanned / corrected
  markedByDeviceId Int?    // kiosk / scanner
  scanEventId  Int?
  leaveId      Int?        // approved leave that covers it (locked = leaveId != null && status LEAVE)
  updatedAt    DateTime    @updatedAt
  corrections  Correction[]
  @@index([userId, sessionId])
}

model Correction {          // one row per manual change; feeds AttendanceRecord.corrections
  id           Int       @id @default(autoincrement())
  attendanceId Int
  byId         Int
  fromStatus   AttendanceStatus?
  toStatus     AttendanceStatus
  fromTime     DateTime?
  toTime       DateTime?
  reason       String
  createdAt    DateTime  @default(now())
  attendance   Attendance @relation(fields: [attendanceId], references: [id])
}

enum DeviceKind { KIOSK FIXED_SCANNER STAFF_PHONE }
model Device {
  id           Int        @id @default(autoincrement())
  orgId        Int
  name         String
  kind         DeviceKind
  place        String?
  boundGroupId Int?
  keyHash      String     @unique   // sha256 of the key; the key is shown ONCE
  lastSeenAt   DateTime?
  revokedAt    DateTime?
  createdAt    DateTime   @default(now())
  @@index([orgId])
}

enum ScanResult { ACCEPTED DUPLICATE WRONG_CLASS NO_SESSION TOO_EARLY CLOSED UNKNOWN REVOKED INACTIVE }
model ScanEvent {           // append-only: every scan, accepted or not
  id            Int        @id @default(autoincrement())
  orgId         Int
  sessionId     Int?
  userId        Int?
  credentialId  Int?
  deviceId      Int?
  scannedById   Int?
  scannedAt     DateTime   @default(now())
  result        ScanResult
  clientEventId String
  undoToken     String?    // kiosk only, valid 10 s
  undoneAt      DateTime?
  session       Session?   @relation(fields: [sessionId], references: [id])
  @@unique([orgId, clientEventId])
  @@index([orgId, scannedAt])
  @@index([sessionId])
  @@index([userId, scannedAt])
}

enum ActorType { USER DEVICE SYSTEM }
enum AuditAction { CORRECTION KIOSK_UNDO CARD_REISSUE TIMING_CHANGE DEVICE_CHANGE ENROLLMENT_CHANGE SESSION_CANCEL }
model AuditLog {
  id        Int         @id @default(autoincrement())
  orgId     Int
  actorType ActorType
  actorId   Int?
  actorName String      // kept as text so the log survives renames
  action    AuditAction
  target    String      // "Fatima Ahmed · BSCS 5th – A"
  before    String?
  after     String?
  reason    String?
  createdAt DateTime    @default(now())
  @@index([orgId, createdAt])
}

model LeaveRequest {
  // ADD: createdAt DateTime @default(now()), reviewedAt DateTime?, reviewNote String?
}
```

Data step (migration 2):
1. One `TimingPolicy` ORG row per org from `dayStart` → `startTime`, `lateAfterMinutes` → `graceMin`, `workingDays`; plus defaults `endTime 17:00, opensBeforeMin 15, lateCutoffMin 30, afterCutoff LATE, closesAfterEndMin 0`.
2. One PERSON row (groupId null) per user that has `dayStart`/`lateAfterMinutes`/`workingDays` set. Then drop those three User columns.
3. `Session.orgId` from its group; `date` = local date of `startsAt`; `endsAt` = `startsAt + 1 h` where null.
4. `Attendance.source` from `method` (QR → QR_SCAN, CODE → KIOSK, KIOSK → KIOSK, MANUAL → MANUAL).

## 3. Server libraries (apps/api/src/lib)

| File | What it does |
|---|---|
| `timing.ts` (rewrite) | Port `apps/web/src/mocks/timing.ts` **exactly**: `effectiveTiming(layers)`, `statusAt(timing, minute)`, `toMin`. Fallback values identical. Keep `timing.test.ts` and port the 11 cases from `mocks/timing.check.ts` (run with `npx tsx`). |
| `timingLayers.ts` | `layersFor({ orgId, groupId, slotId?, sessionId?, userId? })` → loads TimingPolicy rows and returns them highest priority first: PERSON (groupId match, then groupId null) → SESSION → SCHEDULE → GROUP → DEPARTMENT (the group's) → ORG. `sourceName` = "Your custom timing" / "Today only" / "Weekly schedule" / class name / "Department: X" / "Organization". Also `inheritedFor(scope, id)` = the layers ABOVE that scope (for `GET /timing/inherited`). Cache nothing in V1. |
| `localTime.ts` | Org timezone helpers with `Intl.DateTimeFormat` (no new dependency): `todayIn(tz)` → "2026-11-29", `minuteOfDay(date, tz)`, `isoAt(dateStr, "09:00", tz)` → Date. All "today", session dates and "minutes since start" use the **org timezone**, never the server's. |
| `credential.ts` | `tokenFor(orgId, userId, version)`, `hashToken(t)`, `findByToken(t)` → `{ credential, user, revoked }`, `qrSvg(text)` with the existing `qrcode` package (`toString(..., { type: 'svg', margin: 1, errorCorrectionLevel: 'M' })`). |
| `deviceKey.ts` | `newDeviceKey()` = `"dk_" + 24 random base32 chars` (crypto.randomBytes), `hashKey`, `deviceFromKey(key)`; touches `lastSeenAt`. Online = `lastSeenAt` within 5 min. |
| `audit.ts` | `audit(tx, { orgId, actor, action, target, before?, after?, reason? })`. Called inside the same transaction as the change. |
| `access.ts` | `canManageGroup(user, groupId)`: ADMIN → true; MANAGER → has an active MANAGER enrollment; else false. `myGroupIds(user)`. Every class/session/record/report route uses it; a teacher gets 403 "You can only manage your own classes." |
| `rate.ts` | ADR-010: `rate = round((present + late) / (present + late + absent) * 100)`, `null` when the denominator is 0. LEAVE and CANCELLED sessions never count. One function used by classes, students, reports, dashboard, `/me`. |
| `sessionView.ts` | Builds the web `Session` (with `timing`, `counts`, `teachers`, `room`) and `AttendanceRecord` (with `expectedStart/End`, `markedBy`, `events`, `corrections`, `locked`) from rows. `counts.expected` = active MEMBER enrollments; `notYet` = expected − marked. `events` = the record's ScanEvents + corrections as text lines (same wording as the mock). |

## 4. API routes (every route the web calls)

Legend: **R** = role guard. "Mock" = line in `mocks/handlers.ts` to copy behaviour from. All list routes return `Page<T>` = `{ items, page, pageSize, total }` where the type says so.

### 4.1 Organization, departments, teachers
| Route | R | Does | Mock |
|---|---|---|---|
| `GET /org` | ADMIN | `Org` {id, name, type, timezone} | 71 |
| `PATCH /org` | ADMIN | name (2–100), timezone (IANA name from a whitelist: Asia/Karachi, Asia/Dubai, Asia/Riyadh, Europe/London, America/New_York, UTC) | 72 |
| `GET /departments` | ADMIN, MANAGER | `Department[]` with `classCount`, `archived` | 83 |
| `POST /departments` | ADMIN | `{ name }` unique per org → field error `name: "A department with this name exists."` | 84 |
| `PATCH /departments/:id` | ADMIN | `{ name?, archived? }` | 92 |
| `GET /teachers` | ADMIN, MANAGER | `PersonRef[]` of active MANAGERs (pickers) | 207 |
| **NEW** `GET /teachers/list` | ADMIN | `Page<Teacher>`: `{ id, name, code, email, active, classes: {id,name}[] }`; search, status, page | – (§6.1) |
| **NEW** `POST /teachers` | ADMIN | `{ name, email?, code?, password, classIds[] }` (email or code required) → creates MANAGER + MANAGER enrollments + credential | – |
| **NEW** `PATCH /teachers/:id` | ADMIN | `{ name?, email?, code?, active?, classIds? }` | – |
| keep `POST /members/:id/password` | ADMIN | reset password (exists) | – |

### 4.2 Classes
| Route | R | Does | Mock |
|---|---|---|---|
| `GET /classes` | ADMIN, MANAGER (own) | Query: search (name/code), departmentId, teacherId, status ACTIVE/ARCHIVED/ALL, attention, sort `name|students|rate:asc|desc`, page, pageSize. Returns `Page<ClassGroup>`. `today` = today's session for this class (if any, else from today's schedule slot as SCHEDULED, else NONE). `monthRate` = rate this calendar month. `timingShort` = "09:00–10:00 · grace 10". `needsAttention` = ["No teacher", "No schedule", "Rate below 75%", "Session left open"]. | 100 |
| `GET /classes/:id` | own | one `ClassGroup` | 112 |
| `POST /classes` | ADMIN, MANAGER | `ClassInput`; name unique (field error); a MANAGER creator becomes its teacher | 125 |
| `PATCH /classes/:id` | own | `ClassInput` partial + `rules?` (ClassRules, minPct 50–100) | 132 |
| `POST /classes/:id/archive` | ADMIN | `{ archived }` sets/clears `archivedAt` | 133 |
| `GET /classes/:id/enrollments` | own | `EnrollmentRow[]` (students and teachers) with `hasCustomTiming`, `rate` | 136 |
| `PATCH /classes/:id/enrollments` | own | `{ add?, remove?, moveTo?, teachers? }`: add students (must be MEMBER of the org), remove (sets `active=false`, keeps history), move (remove here + add to `moveTo`), `teachers` = full list of MANAGER ids (≥1). Audit `ENROLLMENT_CHANGE`. Returns `{ ok, studentCount }` | 142 |
| `GET /classes/:id/schedule` | own | `ScheduleSlot[]` | 155 |
| `PUT /classes/:id/schedule` | own | `{ slots, force }`: replace all slots of the class. Validate end > start. Conflicts: overlapping slots of this class on the same weekday, or a teacher of this class teaching another class at an overlapping slot. If conflicts and `!force` → **409** `{ message, conflicts: string[] }` (web reads `conflicts`). | 156 |
| `GET /classes/:id/sessions` | own | `Session[]`, newest first, last 60 days | 177 |
| `GET /classes/:id/custom-timings` | own | `{ student, fields }[]` = PERSON policies with this groupId | 183 |
| `PUT /classes/:id/custom-timings/:uid` | own | PERSON policy (groupId = class) with only `startTime, graceMin, lateCutoffMin, workingDays` (PERSON_KEYS) | 187 |
| `DELETE /classes/:id/custom-timings/:uid` | own | delete it | 193 |

### 4.3 Timing
| Route | R | Does | Mock |
|---|---|---|---|
| `GET /timing/policies/:type/:id` | ADMIN (ORG, DEPARTMENT), own (GROUP) | `TimingPolicy` {scopeType, scopeId, fields} (only the set fields) | 208 |
| `PUT /timing/policies/:type/:id` | same | body = `TimingFields`; validate with the same rules as `apps/web/src/lib/validate.ts` (`validateTiming`): times HH:MM, end > start, 0 ≤ grace ≤ lateCutoff ≤ 240, opensBefore 0–240, workingDays ≥ 1. Field errors keyed by TimingKey. Missing key = inherit (set null). ORG must keep every field set. Audit `TIMING_CHANGE` with before/after text. | 209 |
| `GET /timing/inherited/:type/:id` | same | `EffectiveTiming` from the levels above | 201 |
| `GET /timing/effective?groupId&sessionId&userId&exclude` | own | `EffectiveTiming`; `exclude=PERSON` skips the person layer | 196 |

### 4.4 Sessions, scanning, kiosk
| Route | R | Does | Mock |
|---|---|---|---|
| `GET /sessions/today` | ADMIN, MANAGER (own) | **Creates on demand**: for every active class (own classes for a teacher) with a slot today (weekday in org tz, inside validFrom/To, working day) and no session row yet → insert SCHEDULED session (startsAt/endsAt from the effective timing). Unique (groupId, slotId, date) makes it safe to run twice. Returns today's sessions in start order (+ extra sessions). | 222 |
| `GET /sessions/:id` | own | `Session` | 226 |
| `POST /sessions` | own | `StartSessionInput & { sessionId? }`: with `sessionId` → SCHEDULED → LIVE, `startedById`; without → extra session for `groupId` starting now, ending now + class duration (or 60 min). `override` (TimingFields) → SESSION TimingPolicy. 409 if the class already has a LIVE session. | 227 |
| `POST /sessions/:id/end` | own | LIVE → ENDED, `endedAt`. In one transaction: every active MEMBER without Attendance → `ABSENT` (`AUTO_ABSENT`), or `LEAVE` (`source LEAVE`, `leaveId`) if an APPROVED leave covers the session date. | 246 |
| `POST /sessions/:id/cancel` | ADMIN | `{ reason ≥3 }` SCHEDULED/LIVE → CANCELLED; no absents; excluded from all rates. Audit `SESSION_CANCEL`. | 256 |
| `POST /scans` | ADMIN, MANAGER, or a **device key** (no login) | The core. See §5. | 273 |
| `POST /kiosk/undo` | device key | `{ scanEventId, undoToken }`: same device, ≤ 10 s (allow 11 s), not undone → delete the Attendance written by that scan (status back to not marked), set `undoneAt`, audit `KIOSK_UNDO` (actor DEVICE). Else 404 "Nothing to undo." / 409 "Too late to undo. Ask your teacher." | 323 |
| `GET /devices/lookup?key=` | none (key is the auth) | `Device` for the kiosk header; 401 if unknown/revoked | 457 |
| `GET /demo/cards` | – | **Demo only. Do NOT build.** Hide the Demo cards block when `MOCKS` is false (it already is). | 336 |

Device auth: the kiosk sends the key in the body as `deviceKey` (current web) — also accept header `x-device-key`. Write a `deviceAuth` middleware that sets `req.device`. `POST /scans` accepts either a logged-in staff user or a device.

### 4.5 Attendance records and corrections
| Route | R | Does | Mock |
|---|---|---|---|
| `GET /attendance/sessions` | ADMIN, MANAGER (own) | Query from, to (dates), departmentId, classId, teacherId, status, page, pageSize → `Page<Session>` newest first | 262 |
| `GET /attendance/records?sessionId` | own | `AttendanceRecord[]`: one per active enrolled student (status null = not marked) **plus** anyone marked who is not enrolled ("Mark anyway") | 353 |
| `POST /attendance/records/:id/correct` | own | `{ sessionId, userId, status, time?, reason }` (`:id` may be 0 = no record yet → create). Reason required if class `rules.reasonRequired` or the record already had a status (min 3). Locked (approved leave) → 409. Writes Correction + Attendance `source MANUAL`, `markedById`, recompute `lateByMin` from `time` with the timing rules when PRESENT/LATE. Audit `CORRECTION`. Returns the record. | 374 |
| `POST /attendance/records/bulk-correct` | own | `{ items: {sessionId,userId}[], status, reason }` → same per item in one transaction; skips locked; returns `{ changed }`. Used by the Roster "Save attendance" (reason "Marked from the roster") and by bulk correct. | 379 |

### 4.6 Students, cards, me
| Route | R | Does | Mock |
|---|---|---|---|
| `GET /students` | ADMIN | Query search (name/code/email), classId, departmentId, status, card=REISSUED, customTiming, below75, sort `name|code|rate|lastSeen`, page, pageSize → `Page<Student>` | 395 |
| `POST /students` | ADMIN | `StudentInput` **+ `password?`** (see §6.3): code unique per org (field error `code`), email unique, classIds → MEMBER enrollments, `custom` → PERSON policy (groupId null), credential v1 | 427 |
| `PATCH /students/:id` | ADMIN | partial; `classIds` replaces enrollments; `custom: null` clears | 431 |
| `POST /students/bulk` | ADMIN | `{ ids, action, classId? }` ACTIVATE / DEACTIVATE / ASSIGN / UNASSIGN / REISSUE → `{ changed }` | 432 |
| `GET /students/:id/records?from&to` | ADMIN, MANAGER (shared class) | `MyRecord[]` | 75 |
| `POST /members/:id/credential/reissue` | ADMIN | revoke current credential (`revokedAt`), create version+1; audit `CARD_REISSUE` (before "Card v1", after "Card v2"); `{ version }` | 448 |
| `GET /members/qr?ids=1,2` | ADMIN, MANAGER (own students) | `CardData[]` {id, name, code, orgName, svg, classes (first 2 names)} for printing | 449 |
| `GET /me/qr` | any logged-in | `MyQr` for the current user (svg, token, version, issuedAt, name, code, orgName, classes, revoked) | 44 |
| `GET /me/today` | MEMBER | `MemberToday`: today's sessions of my classes (create SCHEDULED on demand like `/sessions/today`), my record, my effective timing; `month` counts + percent | 52 |
| `GET /me/records?from&to` | MEMBER | `MyRecord[]` (record + className + date) | 63 |

### 4.7 Reports, dashboard, devices, audit
| Route | R | Does | Mock |
|---|---|---|---|
| `GET /dashboard/v2` | ADMIN, MANAGER (own classes) | `DashboardV2` for today. `attention`: LEFT_OPEN = LIVE after `endsAt + closesAfterEnd` ("X is still open after its end time (HH:MM)"), NOT_STARTED = SCHEDULED past start + grace ("X has not started (was due HH:MM)"), LOW_RATE = class month rate < minPct. `timeline` = teacher's own sessions today. `devices` counts (admin). | 476 |
| `GET /reports/v2/:type` | ADMIN, MANAGER (own) | types overview, by-class, by-student, late, absent, leave; filters from, to, departmentId, classId, studentId, status, search. Only ENDED sessions. `absent.consecutive` = longest run of ABSENT by date. `overview.byWeek` label "Week of DD/MM". **Write these as SQL aggregates (Prisma `groupBy` / `$queryRaw`), not loops over every row.** | 501 |
| `GET /reports/register-v2?classId&month` | own | `Register` (see `components/reports/register.ts`): `days` of the month, `members` with `cells` per day, `summary`, `short` (below minPct), `shortBelow` | 564 |
| keep `GET /reports/register.xlsx` | own | update to read the new tables (Excel export, MVP #8) | – |
| `GET /devices` | ADMIN | `Device[]` (online = seen ≤ 5 min) | 456 |
| `POST /devices` | ADMIN | `{ name, kind, place?, boundGroupId? }` → `{ device, key }` (key shown once); audit `DEVICE_CHANGE` | 458 |
| `POST /devices/:id/revoke` | ADMIN | set `revokedAt`; audit | 465 |
| `GET /audit-log` | ADMIN | `Page<AuditEntry>`; filters from, to, actor (name contains), action | 466 |

### 4.8 Keep, change, delete
- **Keep:** `/auth/*`, `/leaves/*`, `/orgs/current*` (onboarding), `/members/:id/password`, `/members/import` (update it to write Enrollment + Credential), `/reports/register.xlsx`.
- **Change:** `POST /leaves` must also accept `MANAGER` (teachers ask for their own leave; reviewers = ADMIN). `/leaves?status=` for a MANAGER lists only students of their classes (already) and their own requests under `mine=1`. Approving leave turns existing ABSENT records in the range into LEAVE (`source LEAVE`, `leaveId`, locked) — check it uses the new columns.
- **Onboarding:** `POST /orgs/current/onboarding` must also upsert the ORG TimingPolicy and create Department rows for the departments typed in.
- **Delete** after the web stops calling them (ADR-015): `/checkins/*` (student scan, code, shared KIOSK_KEY), `/sessions/:id/qr`, `/sessions/:id/live` (SSE; the web polls every 5 s now), `/sessions/:id/manual`, `/sessions/groups`, `/groups/*`, `/dashboard/today`, `/me/attendance`, `/reports/register` (JSON), `lib/qrToken.ts`, `lib/live.ts`, `Session.classCode`, env `KIOSK_KEY`. Run `grep -r` on `apps/web/src` for each path before deleting.

## 5. `POST /scans` step by step (the heart of V1)

Input (Zod): `{ token: string 1–200, byCode?: boolean, sessionId?: int, clientEventId: uuid, scannedAt?: ISO, deviceKey?: string }`. Caller = staff user **or** device (one of the two, else 401).

1. **Idempotency:** if a ScanEvent with (orgId, clientEventId) exists → return the same response again (store enough to rebuild it, or re-run read-only). No second event.
2. **Who:** `byCode` (kiosk numpad, only allowed for devices) → user by `code` in the org. Else `findByToken`. Results: no match → `UNKNOWN` "Not a MarkIt card." · revoked credential → `REVOKED` "Card replaced. See the office." · `!user.active` → `INACTIVE` "Account inactive. See the office."
3. **Which session:**
   - staff with `sessionId` → that session; must exist in the org (`NO_SESSION`), caller must `canManageGroup` (403).
   - device (no sessionId) → candidates = today's sessions (SCHEDULED or LIVE; create SCHEDULED from slots first) of classes where the user has an active MEMBER enrollment, class `rules.kiosk` true, device `boundGroupId` matches if set, and now is inside `[start − opensBefore, end + closesAfterEnd)`. Pick the one whose start is nearest to now. None → `NO_SESSION` "No class for you right now." A SCHEDULED pick becomes LIVE (`startedById` null, startedBy = device).
4. **Enrolled?** not an active MEMBER of the session's class → `WRONG_CLASS` "Not in {class}." (the teacher may "Mark anyway" = `correct` with reason).
5. **Closed?** session ENDED/CANCELLED → `CLOSED` "This session is closed."
6. **Duplicate?** Attendance exists with PRESENT/LATE → `DUPLICATE` "Already marked {Present|Late} at HH:MM." (+ `firstScanAt`).
7. **Timing:** `effectiveTiming(layersFor(org, group, slot, session, user))`, minute of now **in the org timezone** (use server time; `scannedAt` is ignored in V1). `statusAt` → `TOO_EARLY` "Too early. Scans open at HH:MM." / `CLOSED` / ACCEPTED with PRESENT, LATE (lateByMin) or `afterCutoff`.
8. **Write** in one transaction: upsert Attendance (status, checkedInAt now, lateByMin, source `KIOSK` for devices else `QR_SCAN`, markedById / markedByDeviceId, scanEventId); a LEAVE record that is locked stays LEAVE? → **No**: a person on approved leave who scans counts as Present/Late (Revised Flow Plan §7), so overwrite and clear `leaveId`. Insert ScanEvent (result, undoToken for devices = random 16 chars). Touch `device.lastSeenAt`.
9. **Every** outcome (also rejections) inserts a ScanEvent (`result`, user if known), so the audit/history is complete.
10. Response `ScanResponse` with the exact `message` texts above (the web shows them as is).

Test this with a script `apps/api/scripts/scan-check.ts` (tsx) that seeds a tiny org and asserts all 10 results + idempotency + undo window.

## 6. Frontend work left (do it in the same push)

### 6.1 New Teachers page (admin)
- Route `/teachers` (ADMIN), sidebar item "Teachers" (label from `roleLabels(org.type).MANAGER.many`, e.g. "Managers" for offices), between Students and Attendance.
- Copy the Students page pattern: `PageHeader` + `FilterBar` (search, status) + `DataTable` (Name+email, ID, Classes, Status badge, row menu: Edit, Reset password, Deactivate/Activate) + `Pagination` + phone `card`.
- `TeacherDrawer` (copy `StudentDrawer`): name, email, ID, password (create only), classes `ChipSelect`. Use `GET /teachers/list`, `POST /teachers`, `PATCH /teachers/:id`, `POST /members/:id/password` (the existing `ResetPasswordDialog`).
- Add the three routes to `mocks/handlers.ts` too so demo mode keeps working.
- Add the frame to [[Figma Gap List]] → "Frames to draw from code".

### 6.2 Switch off the mocks and remove the legacy paths
- `apps/web/.env.development`: `VITE_USE_MOCKS=false` once every route in §4 exists (keep the mock layer for demos via `.env.development.local`).
- `client.ts`: with the backend done, `REAL_TOO` is no longer needed — every route goes to the API when mocks are off.
- `App.tsx`: `/members` → always `Students`; `/reports/:type?` → always `Reports`. Delete `pages/Members.tsx`, `pages/ReportsLegacy.tsx`, `components/MemberDrawer.tsx`, `components/ImportDrawer.tsx` **only after** moving Excel import onto the Students page (MVP #3 "upload many from Excel": add an "Import from Excel" button on Students that posts to `/members/import`; reuse `ImportDrawer`, so keep that file) and the members QR card dialog if unused (`grep` first).
- `Kiosk.tsx`: remove every `MOCKS ?` branch — real mode = device key + scanner-first + camera + numpad + Undo (what mock mode does today). Storage key `markit.deviceKey`. Remove the demo-key hint.
- `Profile.tsx`: use `myToday()` always (drop `/me/attendance`).
- `DemoDataChip`: already hidden when mocks are off; nothing to do.
- Sidebar org card: read the name from `user.org` (real) — Settings now also reads the real `/org`, so the "MarkIt Test College" vs "Al-Noor" mismatch disappears.

### 6.3 Small gaps found in the cleanup (2026-11-29)
- **Student password:** `StudentDrawer` has no password. Add a "Password" field on create (helper "At least 6 characters. Leave empty to use the ID as the password." — server: if empty and `code.length ≥ 6`, use the code; else field error). Edit mode: a "Reset password" row-menu item on Students (reuse `ResetPasswordDialog`).
- **Teacher leave:** `Leave.tsx` sends MANAGER to `LeaveReview`. Add a tab pair for teachers: "Review" and "My leave" (reuse `MyLeaves` content); `POST /leaves` must accept MANAGER (§4.8).
- **Bulk bar on Students:** show "Activate" only when a selected student is inactive, "Deactivate" only when one is active.
- **Custom timings tab:** "Clear" should be a grey text button with a confirm (it deletes the student's own timing).
- **ScheduleTab lint:** `setState` in effect — fine, but key the component by `data` instead if touched.
- **My QR size:** compute from a `ResizeObserver`/CSS (`width: min(320px, 100%)`) instead of `window.innerWidth` once.
- **Leave cards** were not checked in the browser (no requests existed): after §8 seeds, file one as TEST-001 and review it as admin at desktop and 390 px.

### 6.4 Already done in the frontend (do not redo)
Shared `StatGroup`, `FilterBar`/`FilterToggle`, `DataTable`, text-only `StatusBadge` (no faces), session warning banner, phone layouts, Reports ranked lists. See Dev Log 2026-11-29 "Page-by-page UI cleanup".

## 7. Security and correctness checklist
- Every route: `requireAuth` (or `deviceAuth`), role guard, Zod on body and query, `orgId` from `req.user`/`req.device`, ownership via `canManageGroup`.
- Device keys and card tokens: only hashes in the DB; compare with `timingSafeEqual`; key shown once.
- Rate-limit `POST /scans` per device/user (simple in-memory: 10/s) and `POST /auth/login` (5/min per IP) — tiny middleware, no new dependency.
- Transactions for: scan write, end session, bulk correct, reissue, enrollment change, leave approval.
- Times: store UTC (`DateTime`), compute with the org timezone. Never use `new Date().getDay()` on the server for "today".
- Indexes listed in §2 exist (check with `SHOW INDEX`).
- No `console.log` of tokens or keys.

## 8. Seeds and demo data
- `prisma/seed.ts`: org (timezone), ORG TimingPolicy, 2 departments, admin, teacher, 10 students `BSCS-21-001…010` with credentials, 2 classes with enrollments and weekly slots for Mon–Sat, 1 kiosk device with a **fixed demo key printed to the console** (e.g. `dk_demo_main_gate_2026`, dev only).
- `prisma/seed-testers.ts`: keep `test.admin`, `test.teacher`, `TEST-001…003` (password `password123`); enroll the testers into the seeded classes; give the teacher a class with a slot **every day at the current hour** so scanning can be tested any time.
- `prisma/seed-demo.ts` (`--reset`): 4 weeks of ENDED sessions with realistic Present/Late/Absent/Leave mixes, a few corrections and reissues so Reports, Register, History and the Audit log show data. Mirror `apps/web/src/mocks/seed.ts`.

## 9. Order of work (each step ends type-checked and tested)

| # | Step | Check |
|---|---|---|
| 1 | Branch `backend/scan-flow`; read §0 files | `git status` clean of surprises |
| 2 | Migration 1 + data step | `npx prisma migrate dev`; old logins still work; `SELECT` counts match |
| 3 | Migration 2 + data step | same; `npx prisma generate` |
| 4 | `lib/` files (§3) + port timing tests | `npx tsx src/lib/timing.test.ts` passes all cases |
| 5 | Org, departments, teachers, classes, enrollments, schedule, custom timings, timing (§4.1–4.3) | web with mocks off: Classes, Class detail all tabs, Settings Organization / Default timing / Departments |
| 6 | Sessions today/start/end/cancel, attendance list, records, corrections (§4.4–4.5 minus scans) | Today, Start, Roster save, End → absents, Attendance, Records, correction history |
| 7 | Credentials, students, `/me/*` (§4.6) | Students page, add/edit/bulk/reissue/print; student Home, My QR, History |
| 8 | `POST /scans`, device auth, devices, kiosk undo, audit log (§4.4, §4.7, §5) | `scan-check.ts` passes; teacher scanner (USB field + camera on localhost); kiosk with the seeded key; Undo; Audit log rows |
| 9 | Dashboard v2, reports v2, register-v2, register.xlsx (§4.7) | Dashboard admin + teacher; every Reports tab; CSV, Print, Excel |
| 10 | Leaves change, onboarding change, members/import update (§4.8) | teacher applies leave, admin approves, ABSENT→LEAVE; fresh onboarding; Excel import |
| 11 | Frontend §6 (Teachers page, mocks off, legacy removal, gaps) | `npx tsc -b` in `apps/web`; `npm run lint` no new errors |
| 12 | Delete old routes and files (§4.8) | `grep` shows no web caller; API type-checks (`npx tsc --noEmit` in `apps/api`) |
| 13 | Seeds (§8) and a full walk-through | §10 |
| 14 | Docs: Roadmap, Dev Log, ADR-017/018, API Endpoints, Data Model, Session Handoff, Frontend Rework Status | – |

## 10. Definition of done (from [[MVP Scope]], run with `VITE_USE_MOCKS=false`)
- [ ] A teacher starts a session from Today and scans 3 students' QR codes: one on time (green Present), one late (orange "Late by N min"), one from another class (red "Not in this class"; "Mark anyway" works with a reason).
- [ ] The kiosk (device key from Settings → Devices) marks a fourth student; **Undo** within 10 s works and shows in the Audit log; after 10 s it refuses.
- [ ] Ending the session marks the rest Absent (Leave for approved leave).
- [ ] The admin sees all of it on the Dashboard; a lost card is reissued; the old card scans as "Card replaced".
- [ ] The monthly register exports to Excel; Reports CSV/Print work.
- [ ] Student TEST-001 on a 390 px phone: Home, My QR, History, Leave all real.
- [ ] Admin can add a teacher on the new Teachers page and assign classes.
- [ ] No screen shows "Not available until the backend is ready"; no console errors; `tsc` passes in both apps.
- [ ] Hand tests still open for the owner: phone camera over HTTPS (`npm run dev:phone`), a real USB scanner ([[Pending Tests]]).

---

## Prompt for the next agent

Copy everything between the lines into a new Claude Code session opened in `C:\Users\Ahmed\Documents\CODE\markit`.

---
You are finishing MarkIt V1 (attendance system: Express + TypeScript + Prisma + MySQL + Zod backend in `apps/api`, React + Vite + Tailwind frontend in `apps/web`). Today's goal: every screen works against the real backend with `VITE_USE_MOCKS=false`.

1. Read first, in this order: `CLAUDE.md`, `docs/03 Plan/Session Handoff.md`, **`docs/03 Plan/Backend Plan.md` (your task list — follow it section by section)**, `docs/03 Plan/Revised Flow Plan.md` §4–§7, `apps/web/src/api/contracts.ts` (the API contract) and `apps/web/src/mocks/handlers.ts` + `apps/web/src/mocks/timing.ts` (a working reference implementation of every route: copy its behaviour and messages; when the plan and the mock disagree on a detail, the mock wins unless it is marked demo-only).
2. Git: create branch `backend/scan-flow` from the current branch (it carries uncommitted frontend work; do not stash or discard it). **Do not commit anything**; the owner commits.
3. Work through Backend Plan §9 steps 1–14 in order without stopping to ask between steps (owner rule: finish the whole thing; only stop for something unsafe or truly blocked). After each step run the check in that row (`npx tsc --noEmit` in `apps/api`, `npx tsc -b` in `apps/web`, the scripts named there) and fix failures before moving on.
4. Rules: Zod on every body and query; take `orgId` and role only from `req.user` / `req.device`; ownership via `canManageGroup`; only hashes of card tokens and device keys in the DB; transactions for multi-row writes; org timezone for every "today"/minute calculation; keep code simple with a 2–3 line comment at the top of each new file (the owner is learning); no V2 features.
5. Database: the owner's local MySQL has real rows. Write the data steps in Backend Plan §2 so `prisma migrate dev` keeps them. Never run `prisma migrate reset` or drop the database without asking the owner first.
6. Frontend (Backend Plan §6): build the Teachers page, switch the mocks off, remove the legacy paths (Members, ReportsLegacy, kiosk mock branches) only after `grep` shows nothing uses them, and fix the small gaps listed in §6.3. Reuse the shared components (`PageHeader`, `FilterBar`, `DataTable`, `StatGroup`, `StatusBadge`, `Card`, drawers); do not invent new styles. Badges are text only for real statuses.
7. Verify in the browser at the end (start with `npm.cmd run dev` from the repo root; test logins in `README.md`, password `password123`): walk the Definition of done in Backend Plan §10 as admin, teacher, kiosk and student (student at 390 px width). Report what passed and anything that failed, with the error text.
8. When finished: tick `docs/03 Plan/Roadmap.md`, add `docs/03 Plan/Dev Log/<today>.md`, write ADR-017 (schema v2) and ADR-018 (card tokens and device keys) in `docs/04 Decisions/`, update `docs/02 Tech/API Endpoints.md`, `docs/02 Tech/Data Model.md`, `docs/03 Plan/Frontend Rework Status.md` and overwrite `docs/03 Plan/Session Handoff.md`. Then give the owner a short summary: what works, what is left, how to test, and the exact git commands to commit when they are ready.
---
