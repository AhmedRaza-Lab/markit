# Revised Flow Plan: staff scan the student's QR

Written 2026-11-29 on branch `plan/scan-flow-rework` (not committed, not merged to `main`; [[Git Workflow]]). **Status: ACCEPTED 2026-11-29.** The owner accepted all proposals B1–B8 (section 9).
Decision record: [[ADR-015 Staff scan student QR]] (accepted).

## 0. The problem in one paragraph
Today the teacher's screen shows a rotating QR and **students scan it with their phones** (plus a class code). The owner wants the opposite:
- **Every student has their own QR**, in the app and printed as a card.
- **The teacher, admin or kiosk scans it.**

At the same time, timing must be real:
- start and end time, grace period, late cutoff;
- set per organization, department, class or session, with per-person exceptions.

Classes must be clear when a student is in several of them, and the design must scale to thousands of classes and physical scanners.

---

## 1. Work done so far

| Area | Done | Partly done | Not done |
|---|---|---|---|
| **Figma** (`on0vNAQh8bBKWpo5ooTY5O`) | 27 frames, component kit, tokens | – | Nothing for the new flow. The **student scan frames 08, 18–20 and the teacher QR frame 12 are now the wrong flow**; no frames yet for "My QR", the teacher scanner, schedules or devices |
| **Docs / spec** | MVP Scope, Data Model, API Endpoints, ADR-001–014, design spec `docs/06 Design/` (S1–S21, components, checklist), Roadmap, Dev Logs, Git Workflow, Design Polish Status | The design spec describes the **old** flow (S6 QR tab, S7 student scan) | Spec for the new flow (this plan is step 1) |
| **Frontend** (`apps/web`) | V1 pages built (Weeks 1–4). Design polish P1–P12. Student Home / History / Leave rebuilt after critique | All of it is **uncommitted** on `design/ui-polish` (carried onto this branch) | My QR page, teacher scanner, kiosk scanner, schedules and devices screens |
| **Backend / API** (`apps/api`) | Auth, orgs, onboarding, groups, members (+ Excel import + personal QR `GET /members/:id/qr`), sessions (start/end, rotating QR, class code, live SSE, manual), check-ins (scan / code / kiosk), dashboard, reports + xlsx, leaves, auto-absent on end. All on `main` | Kiosk accepts a typed ID only, with one shared `KIOSK_KEY` | Items D1–D19 from [[04 Data Model]]; everything in this plan |
| **Database** (MySQL, Prisma) | 7 tables: Organization, User, Group, Membership, Session, Attendance, LeaveRequest. 3 migrations. Seed, demo seed, test accounts (`npm run seed:testers`) | `User.qrToken` exists (static personal token) but nothing scans it yet | Department, Schedule, timing policy, Device, ScanEvent, AuditLog, credential versioning |

---

## 2. Revised attendance flow (who does what)

### Student / member (phone)
1. **Home → My QR**: a full-screen QR with name, ID, photo-free card look, screen brightness hint. Big enough to scan from 30 cm.
2. **Print my card** (PNG / print sheet). The same QR the admin prints on the ID card.
3. After a scan, the student sees their result on **Home** ("Present · 09:02 · BSCS 5th – A"), refreshed live or on reload.
4. History, Leave and Profile stay as rebuilt.
5. **Removed:** student camera scanning and class codes (see V2: "self check-in" as an optional org setting).

### Teacher (Manager): laptop, tablet or phone
1. **Today** list: their classes for today from the **schedule** (start–end, room). Each one shows **Start**, or **Open** if it's already live.
2. **Live session = scanner screen**:
   - A camera viewfinder (front or back camera), **or** a USB/Bluetooth scanner. A keyboard-wedge scanner types the token and presses Enter, so it needs no driver.
   - Each scan gives an instant result card and a sound or vibration:
     - **green** "Ali Raza · Present · 09:02";
     - **orange** Late;
     - **blue** already marked;
     - **red** "Not in this class" / "Unknown card" / "Card replaced".
   - Beside it, the **Roster** (already built) with Mark all present, exceptions and the save bar. It's used for students without a card or phone.
   - Counter: "32 / 45 in".
3. **End session**: the timing rules decide Late, then auto-Absent and Leave run (as today).

### Admin
- Same scanner for any class.
- **Setup:**
  - departments → classes → enrollments (who is in which class);
  - schedules (weekly timetable);
  - timing policies;
  - devices (kiosks / fixed scanners);
  - print QR cards in bulk;
  - reissue a lost card.
- **Watch:** dashboard, reports, audit log.

### Kiosk / fixed scanner (gate or classroom door)
1. A device registered by the admin gets its **own device key**, replacing the one shared `KIOSK_KEY`. It is bound to a campus, room or class (optional).
2. Idle screen: "Show your QR to the scanner", with camera or USB scanner input. The numpad stays as a fallback for typing the ID.
3. On a scan the server **decides which session** (rules in §6 "Which session?"). The result shows full-panel for 3 s, with Undo for 10 s ([[ADR-014 Kiosk undo and audit log]]).

### Flow picture
```mermaid
sequenceDiagram
  participant S as Student (My QR)
  participant D as Scanner (teacher phone / kiosk / USB)
  participant API
  participant DB
  S->>D: shows QR (app or printed card)
  D->>API: POST /scans {token, sessionId? , deviceId?, scannedAt, clientEventId}
  API->>DB: resolve credential -> user; find session; check enrollment
  API->>API: timing rules -> PRESENT / LATE / reject
  API->>DB: ScanEvent (always) + Attendance (first valid scan)
  API-->>D: result (name, status, time) -> green/orange/blue/red
```

---

## 3. Screen changes

| Screen | Change |
|---|---|
| Student **Home** | Add a **My QR** button (big, top). Today card shows the result of the staff scan; the "Scan to check in" button is removed |
| Student **My QR** (new, replaces Scan tab) | Full-screen QR, name, ID, class list, "Turn up brightness", **Print card** / Download PNG. Tab bar becomes Home · **My QR** · History · Profile |
| Student scan pages (S7: 08, 18, 19, 20) | **Removed** from V1 (kept in code behind a V2 "self check-in" setting, or deleted) |
| Teacher **Live session** (S6) | The "QR code" tab becomes **Scanner** (camera + USB input + last-scan result card + sound). The Roster tab stays. Class code and rotating QR are removed |
| Teacher **Today** (class picker) | List from the schedule: time, room, enrolled count, Start/Open. "Start an extra session" for unscheduled ones |
| **Kiosk** (S8) | Scanner-first idle screen ("Show your QR"), numpad as fallback, device setup instead of the shared key, Undo |
| Admin **Classes** (Settings → Classes) | Becomes its own page **Classes**: department tree, class detail with **Enrolled** list (add / remove / bulk move), teachers, **Schedule** tab, **Timing** tab |
| Admin **Schedules** (new, inside class) | Weekly slots: day, start, end, room, valid from–to |
| Admin **Timing** (Settings) | Org defaults + "override for this department / class" + session override at start time; the per-person custom timing stays (ADR-006) |
| Admin **Devices** (new, Settings) | Register a kiosk/scanner, name, place, key (shown once), last seen, revoke |
| Admin **Members** | Row menu: **Reissue QR card**. Bulk print cards (already built) |
| Admin **Audit log** (new, small) | List of corrections, undo and reissue: who, what, when, before → after |
| Figma | New frames: My QR, Teacher Scanner, Kiosk scanner idle/result, Classes detail (Enrolled / Schedule / Timing), Devices. Mark 08, 12 (QR panel), 18–20 as old flow |

---

## 4. Timing rules and custom timings

### The fields (one "timing policy")
| Field | Meaning | Example |
|---|---|---|
| `startTime`, `endTime` | When the class or session runs | 09:00–10:00 |
| `opensBeforeMin` | Scans are accepted from this long before the start | 15 → from 08:45 |
| `graceMin` | Arriving within this counts as **Present** | 5 → until 09:05 |
| `lateCutoffMin` | After grace and up to this is **Late** | 30 → 09:05–09:30 |
| `afterCutoff` | What a scan after the late cutoff gives: `LATE` (still late) or `ABSENT` (too late, recorded but counts as absent) | `LATE` |
| `closesAfterEndMin` | Scans stop this long after the end | 0 |
| `workingDays` | Days that count | Mon–Sat |

### Status from the arrival time (the server decides, never the device)
```
t < start − opensBefore            → rejected "Too early" (ScanEvent only)
t ≤ start + grace                  → PRESENT
t ≤ start + lateCutoff             → LATE
t <  end + closesAfterEnd          → afterCutoff (LATE or ABSENT)
t ≥ end + closesAfterEnd           → rejected "Session closed"
No valid scan when session ends    → ABSENT (or LEAVE if approved leave covers the date)
```

### Where timings come from (first one set wins, top to bottom)
1. **Person** custom timing (ADR-006: night shift, part-timer), for start, grace, late cutoff and working days only.
2. **Session** override (set when starting it, e.g. "today starts 09:15").
3. **Schedule slot** (weekly timetable: Mon 09:00–10:00).
4. **Class / group** policy.
5. **Department** policy.
6. **Campus** policy (V2).
7. **Organization** default (always set at onboarding).

Settings show the **effective** value with where it comes from ("15 min, from Department: Computer Science"), so nobody has to guess.

---

## 5. Group / class model

- **Organization → (Campus, V2) → Department → Class (group)**. A class may have a parent for sections, e.g. "BSCS 5th" → "Section A / B" (optional `parentId`).
- **Enrollment** = one row per (person, class), with `role` (`MEMBER` = student, `MANAGER` = teacher), `active`, `validFrom/validTo`.
  - A student can be in **many classes** with no confusion, because every session belongs to exactly one class and the scan is checked against that class's enrollments.
- **Schedule** = weekly slots per class (day, start, end, room).
- **Session** = one occurrence of a class on a date, created when the teacher starts it, when the kiosk needs it, or by a nightly job (V2), from the schedule.
- Bulk tools: Excel import puts people into classes (exists); **Move students** between classes (term change); **Archive class** at the end of term (keeps history; replaces delete).

---

## 6. Scalable database schema (proposal)

Design rules:
- Every table carries `orgId` (multi-tenant filter + index).
- IDs are `BigInt` auto-increment (MySQL friendly).
- Scans are **append-only events**. The final status lives in one row per (session, person), so reports stay fast.
- Nothing is hard-deleted that history needs (use `archivedAt`).

```mermaid
erDiagram
  Organization ||--o{ Campus : has
  Organization ||--o{ Department : has
  Department ||--o{ ClassGroup : has
  ClassGroup ||--o{ ClassGroup : "sections"
  ClassGroup ||--o{ Enrollment : has
  User ||--o{ Enrollment : in
  User ||--o{ Credential : "QR cards"
  ClassGroup ||--o{ ScheduleSlot : timetable
  ClassGroup ||--o{ Session : runs
  ScheduleSlot ||--o{ Session : creates
  Session ||--o{ Attendance : "final result"
  Session ||--o{ ScanEvent : scans
  Device ||--o{ ScanEvent : made
  User ||--o{ ScanEvent : scanned
  TimingPolicy }o--|| Organization : "scoped"
  User ||--o{ LeaveRequest : applies
  Organization ||--o{ AuditLog : logs
```

| Table | Key fields | Notes / indexes |
|---|---|---|
| **Organization** | id, name, type, timezone, onboardedAt | `timezone` added (needed for thousands of sessions and correct "today") |
| **Campus** (V2 data, table now) | id, orgId, name | nullable FKs elsewhere |
| **Department** | id, orgId, campusId?, name, archivedAt | replaces the free-text `Group.department`; unique (orgId, name) |
| **ClassGroup** (rename of Group) | id, orgId, departmentId?, parentId?, name, code (e.g. DS-204 label), room?, archivedAt | unique (orgId, name); index (orgId, departmentId) |
| **User** | id, orgId, name, email?, code?, role, active, dayStart?/lateAfter?/workingDays? (ADR-006) | unique (orgId, code); email unique |
| **Enrollment** (replaces Membership) | userId, groupId, role (MEMBER / MANAGER), active, validFrom?, validTo? | PK (userId, groupId); index (groupId, role, active) |
| **Credential** | id, orgId, userId, type (QR_STATIC / QR_ROTATING V2 / NFC V2), tokenHash, version, issuedAt, revokedAt? | unique tokenHash; **Reissue** = revoke + new version; replaces `User.qrToken` |
| **TimingPolicy** | id, orgId, scopeType (ORG / CAMPUS / DEPARTMENT / GROUP / SCHEDULE / SESSION), scopeId, startTime?, endTime?, opensBeforeMin?, graceMin?, lateCutoffMin?, afterCutoff?, closesAfterEndMin?, workingDays? | unique (scopeType, scopeId); every field nullable = "inherit" |
| **ScheduleSlot** | id, orgId, groupId, weekday, startTime, endTime, room?, validFrom?, validTo? | index (orgId, weekday); (groupId) |
| **Session** | id, orgId, groupId, scheduleSlotId?, date, startsAt, endsAt, status (SCHEDULED / LIVE / ENDED / CANCELLED), startedById?, isGate | unique (groupId, scheduleSlotId, date) stops duplicates; index (orgId, status, startsAt), (groupId, startsAt) |
| **Device** | id, orgId, campusId?, name, kind (KIOSK / FIXED_SCANNER / STAFF_PHONE), keyHash, boundGroupId?, room?, lastSeenAt, revokedAt? | replaces the shared `KIOSK_KEY` |
| **ScanEvent** (append-only) | id, orgId, sessionId?, userId?, credentialId?, deviceId?, scannedById?, scannedAt, receivedAt, result (ACCEPTED / DUPLICATE / WRONG_CLASS / NO_SESSION / TOO_EARLY / CLOSED / UNKNOWN / REVOKED), clientEventId | unique (deviceId, clientEventId) = safe retries / offline replay; index (orgId, scannedAt), (sessionId), (userId, scannedAt). Monthly partitions later (V2) |
| **Attendance** (final) | id, orgId, sessionId, userId, status, firstScanAt?, source (SCAN / KIOSK / MANUAL / AUTO_ABSENT / LEAVE), scanEventId?, updatedById?, note? | unique (sessionId, userId); index (userId, sessionId), (orgId, status) |
| **LeaveRequest** | + createdAt, reviewNote, reviewedAt | (D9, D10) |
| **AuditLog** | id, orgId, actorType (USER / DEVICE / SYSTEM), actorId, action, entity, entityId, before JSON, after JSON, createdAt | index (orgId, createdAt), (entity, entityId) |

**Why it scales to thousands of classes:**
- A scan does at most 3 indexed lookups: tokenHash → user; session (by id on the teacher device, or by enrollment + time window on a kiosk); enrollment PK.
- Reports read `Attendance` only.
- `ScanEvent` can be partitioned and archived by month.
- Sessions come from schedules automatically: a nightly job (V2) creates `SCHEDULED` rows, or they are created on demand (V1).

### Which session does a scan belong to?
- **Teacher or admin scanner:** the session is the one open on the screen. Then check the enrollment.
- **Kiosk or fixed scanner:**
  1. Candidates = the person's enrolled classes that have a session whose window (opens-before … end) contains now. If the device is bound to a room or class, only those.
  2. Exactly one candidate → use it (create it from the schedule slot if it doesn't exist yet).
  3. More than one (overlap) → the one whose **start is nearest to now**. The ScanEvent notes the others; the admin sees "overlap" in the audit view.
  4. None → V1: the daily **gate** session ([[ADR-009 Kiosk gate session]]). V2: "no class now" result.

---

## 7. Edge cases

| Case | Rule |
|---|---|
| **Duplicate scan** (same person, same session) | First valid scan wins. Later scans → ScanEvent `DUPLICATE`, blue "Already marked 09:02". No status change |
| **Duplicate request** (network retry) | Same `clientEventId` from the same device → returns the first result, no second event |
| **Wrong class** | Not enrolled in this session's class → `WRONG_CLASS`, red, nothing written to Attendance. The teacher can add them with "Mark anyway" (manual, audit-logged) |
| **Student in multiple classes** | No conflict: each session checks its own class. The student's Home lists each class separately |
| **Overlapping sessions** | Teacher device: explicit session. Kiosk: nearest start (§6). Same class twice at the same slot is blocked by unique (groupId, slot, date) |
| **Late arrival** | Timing rules §4: PRESENT → LATE → `afterCutoff`; computed on the server with the event time |
| **Too early / after close** | Rejected with a reason; ScanEvent kept |
| **Approved leave** | Scan during approved leave → still recorded as Present/Late (they came). No scan → LEAVE at session end. Approving leave later turns ABSENT → LEAVE (as today) |
| **Lost or shared card** | Admin **Reissue**: old credential `revokedAt` → scans give red "Card replaced, see office" (`REVOKED`) |
| **Unknown QR** | `UNKNOWN`, red "Not a MarkIt card" |
| **Deactivated student** | Rejected "Account inactive" |
| **Scanner failure / camera blocked** | Teacher: switch to USB input or Roster. Kiosk: numpad fallback. Health: `Device.lastSeenAt` shows offline kiosks to the admin |
| **Offline device** (V2) | Device queues scans with `scannedAt` + `clientEventId` and replays them; the server uses `scannedAt` (within limits) for the timing |
| **Manual correction** | Roster or Past sessions → Attendance updated with `source = MANUAL`, `updatedById`, note, plus an AuditLog row with before → after |
| **Kiosk wrong person** | Undo within 10 s from the same device (ADR-014), audit-logged |
| **Clock skew** | The server time is the truth for online scans. Device `scannedAt` is only trusted for offline replay, within ±10 min |
| **Teacher forgets to end** | V1: "End" reminder on the dashboard. V2: auto-end at `endTime + closesAfterEnd` |
| **Session cancelled** | Status `CANCELLED`, no auto-absent, excluded from % |

---

## 8. V1 now vs V2 later

### V1 (do now, in this order: §10)
- **Student My QR** (static credential) + Print card; reissue card.
- **Teacher scanner** (camera + USB keyboard-wedge) + existing Roster.
- **Kiosk** scanner mode + **per-device keys** + Undo (ADR-014).
- **Remove** student self-scan and class code from the UI.
- **Timing:** org + department + class + session override + person (ADR-006); fields start, end, opensBefore, grace, lateCutoff, afterCutoff; server-side rules.
- **Department table** (replaces the free-text field), **Enrollment** with role, **ScheduleSlot** (weekly), sessions created on demand from today's schedule.
- **ScanEvent** + **AuditLog** + **Credential** tables; `Organization.timezone`.
- Edge cases: duplicate, wrong class, overlap (nearest start), late, leave, revoked, manual correction.
- Figma: new frames for My QR, Scanner, Kiosk scanner, Classes detail, Devices.

### V2 (later)
- Campus as a level in use (table exists in V1, empty).
- Nightly job that creates sessions from schedules, and auto-end.
- Offline scanning with replay; physical fixed scanners talking to a device API directly (V1 USB keyboard-wedge already covers simple hardware).
- Rotating in-app QR (stops screenshot sharing) and NFC cards.
- Optional student self check-in (old flow) as an org setting.
- Combined sessions (one lecture for several sections), ScanEvent partitioning, holidays, notifications, check-out / working hours.

---

## 9. Decisions (owner accepted every proposal on 2026-11-29: "Accept proposals")
| # | Question | Decided |
|---|---|---|
| B1 | **Uncommitted work.** About 88 changed files (design polish + student rebuild) are uncommitted and now sit on this branch too. | **Done:** committed as `8b0b6ca` on `design/ui-polish`; `plan/scan-flow-rework` now starts from it. `main` untouched |
| B2 | Remove the student self-scan + class code completely in V1, or keep it hidden as an option? | Remove from the UI in V1; keep the API until V2 decides |
| B3 | A printed card is a static QR, so a photo of it works for a friend. Is that OK for V1? | Yes for V1 (teacher sees the name and face on scan), plus **Reissue**. Rotating in-app QR in V2 |
| B4 | Scan after the late cutoff: Late or Absent? | Org setting `afterCutoff`, default **LATE** |
| B5 | Kiosk with overlapping classes: nearest start, or ask the student? | Nearest start, logged |
| B6 | Timetable: do schools enter weekly schedules in V1, or do teachers just start sessions? | Schedules in V1 (needed for end time, kiosk and lateness), but "Start extra session" stays |
| B7 | Figma first or code first for the new screens? | Figma frames first for My QR, Scanner, Kiosk (your rule: Figma is the source of truth) |
| B8 | ADR-011 "Mark all present" still wanted with the scanner? | Yes, it's the fallback for students without a card |

### Open questions (found while updating the docs, 2026-11-29)
- `docs/06 Design/03 Components.md` and `05 Checklist.md` still mention the old scan flow (QR panel, class-code field, scan sheet). They were not on the step 3 list; update them with the Figma step?
- Where does Today (class picker with schedule) live in the sidebar: keep the name "Check-in" for Admin and "Live session" for Teacher, or rename both to "Today"? The docs use "Today / Live session" for now.
- Does the Manager get read access to a class's Schedule and Timing tabs? The docs say read-only.
- Where are the "session override" fields entered: only in the Start dialog? The docs assume yes.

---

## 10. Next steps in order (with dependencies)
| # | Step | Depends on | Branch |
|---|---|---|---|
| 1 | Owner answers B1–B8; ADR-015 accepted | – | – |
| 2 | Commit the polish work on `design/ui-polish` (if B1 = yes) | 1 | `design/ui-polish` |
| 3 | Update docs: MVP Scope, Data Model, API Endpoints, User Flows, design spec S5–S8 + new screens | 1 | `plan/scan-flow-rework` |
| 4 | Figma: new frames (My QR, Scanner, Kiosk scanner, Classes detail, Devices), mark old ones | 3 | Figma |
| 5 | **Schema migration 1:** Department, Enrollment (from Membership), Credential (from qrToken), Organization.timezone | 3 | `backend/scan-flow` |
| 6 | **Schema migration 2:** TimingPolicy, ScheduleSlot, Session fields (scheduleSlotId, endsAt, status CANCELLED/SCHEDULED), ScanEvent, Device, AuditLog, Attendance.source/updatedById/note | 5 | `backend/scan-flow` |
| 7 | API: `POST /scans` (one endpoint for teacher, admin, kiosk) + timing resolver + session resolver + edge cases | 6 | `backend/scan-flow` |
| 8 | API: credentials (my QR, reissue, bulk), devices, schedules, timing policies, audit log | 6 | `backend/scan-flow` |
| 9 | Web: student My QR + Print card + new tab bar; remove self-scan | 7, 8, 4 | `feature/scan-flow-web` |
| 10 | Web: teacher Scanner tab (camera + USB) + Today from the schedule | 7, 4 | `feature/scan-flow-web` |
| 11 | Web: kiosk scanner + device setup + Undo | 7, 8, 4 | `feature/scan-flow-web` |
| 12 | Web: Classes page (Enrolled / Schedule / Timing), Devices, Audit log, Reissue | 8, 4 | `feature/scan-flow-web` |
| 13 | Seeds: departments, schedules, credentials, a test device; tests for timing rules and edge cases | 7 | `backend/scan-flow` |
| 14 | Hand tests (phone camera, USB scanner, kiosk), then the owner says merge to `main` | 9–13 | – |

---

## 11. Final checklist
- [x] 1. Owner decisions B1–B8 answered (all proposals accepted 2026-11-29)
- [x] 2. ADR-015 accepted (staff scan student QR)
- [x] 3. Polish work committed on `design/ui-polish` (`8b0b6ca`)
- [x] 4. Docs updated: MVP Scope, Data Model, API Endpoints, User Flows, design spec (2026-11-29)
- [ ] 5. Figma: My QR, Teacher Scanner, Kiosk scanner, Classes detail, Devices frames
- [ ] 6. Migration 1: Department, Enrollment, Credential, timezone
- [ ] 7. Migration 2: TimingPolicy, ScheduleSlot, Session fields, ScanEvent, Device, AuditLog, Attendance source
- [ ] 8. `POST /scans` with timing + session resolvers
- [ ] 9. Edge cases: duplicate, retry, wrong class, overlap, too early / closed, revoked, inactive, leave
- [ ] 10. Credentials API: my QR, reissue, bulk print
- [ ] 11. Devices API + per-device keys (shared `KIOSK_KEY` retired)
- [ ] 12. Schedules + timing policies API (effective value with source)
- [ ] 13. Audit log written for manual changes, undo, reissue
- [ ] 14. Student My QR + Print card; tab bar Home · My QR · History · Profile
- [ ] 15. Student self-scan + class code removed from the UI
- [ ] 16. Teacher Scanner tab (camera + USB) + Today list from the schedule
- [ ] 17. Kiosk scanner mode + device setup + Undo
- [ ] 18. Admin Classes page (Enrolled / Schedule / Timing), Devices, Audit log, Reissue card
- [ ] 19. Seeds + timing tests
- [ ] 20. Hand tests: phone camera, USB scanner, kiosk, 2 overlapping classes
- [ ] 21. Owner says merge to `main`

Related: [[ADR-015 Staff scan student QR]], [[MVP Scope]], [[Data Model]], [[04 Data Model]], [[02 Screens]], [[Design Polish Status]], [[Roadmap]]
