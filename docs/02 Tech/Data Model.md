# Data Model (V1)

Built 2026-11-29 ([[ADR-017 Schema v2]]). The exact definition is `apps/api/prisma/schema.prisma`.

Rules:
- Every query is limited to the caller's organization.
- IDs are `Int` auto-increment.
- Every scan is an **event** (`ScanEvent`). The final result is one `Attendance` row per (session, person).
- Nothing that history needs is hard-deleted (`archivedAt`, `active`, `revokedAt`).
- Times are stored in UTC; "today" and minutes are computed in `Organization.timezone`.

```mermaid
erDiagram
  Organization ||--o{ Department : has
  Department ||--o{ Group : has
  Group ||--o{ Group : "sections"
  Group ||--o{ Enrollment : has
  User ||--o{ Enrollment : in
  User ||--o{ Credential : "QR cards"
  Group ||--o{ ScheduleSlot : timetable
  Group ||--o{ Session : runs
  ScheduleSlot ||--o{ Session : creates
  Session ||--o{ Attendance : "final result"
  Session ||--o{ ScanEvent : scans
  Attendance ||--o{ Correction : changes
  User ||--o{ LeaveRequest : applies
```

| Table | Key fields | Notes |
|-------|-----------|-------|
| **Organization** | name, type, timezone, onboardedAt | `dayStart`, `lateAfterMinutes`, `workingDays` remain from onboarding; the app uses the ORG TimingPolicy |
| **Department** | orgId, name, archivedAt | unique (orgId, name) |
| **Group** ("class") | orgId, departmentId?, parentId?, name, code?, room?, archivedAt, rules (JSON: kiosk, reasonRequired, markAll, minPct) | unique (orgId, name) |
| **User** | orgId, name, email?, code?, passwordHash, role, active | unique (orgId, code); email unique |
| **Enrollment** | userId, groupId, role (MEMBER / MANAGER), active | primary key (userId, groupId) |
| **Credential** | userId, tokenHash, tokenHint, version, issuedAt, revokedAt? | [[ADR-018 Card tokens and device keys]] |
| **TimingPolicy** | scopeType (ORG / DEPARTMENT / GROUP / SCHEDULE / SESSION / PERSON), scopeId, groupId (PERSON only, 0 = all classes), startTime?, endTime?, opensBeforeMin?, graceMin?, lateCutoffMin?, afterCutoff?, closesAfterEndMin?, workingDays? | empty = inherit; unique (scopeType, scopeId, groupId) |
| **ScheduleSlot** | groupId, weekday (1–7), startTime, endTime, room?, validFrom?, validTo? | |
| **Session** | orgId, groupId, scheduleSlotId?, date, startsAt, endsAt, status (SCHEDULED / LIVE / ENDED / CANCELLED), startedById?, endedAt?, cancelReason?, isGate | unique (groupId, scheduleSlotId, date) |
| **Attendance** | sessionId, userId, status, source (QR_SCAN / KIOSK / MANUAL / AUTO_ABSENT / LEAVE), checkedInAt?, lateByMin?, markedById?, markedByDeviceId?, scanEventId?, leaveId? | unique (sessionId, userId) |
| **Correction** | attendanceId, byId, fromStatus?, toStatus, fromTime?, toTime?, reason | one row per manual change |
| **Device** | orgId, name, kind, place?, boundGroupId?, keyHash, lastSeenAt?, revokedAt? | "online" = seen in the last 10 minutes |
| **ScanEvent** | orgId, sessionId?, userId?, credentialId?, deviceId?, scannedById?, scannedAt, result, clientEventId, response, undoToken?, undoneAt? | unique (orgId, clientEventId) |
| **LeaveRequest** | userId, type, fromDate, toDate, reason?, status, reviewedById?, createdAt, reviewedAt?, reviewNote? | |
| **AuditLog** | orgId, actorType, actorId?, actorName, action, target, before?, after?, reason? | written in the same transaction as the change |

## Timing order (first level that sets a field wins)
Person (for this class, then all classes) → today only → the session's slot → class → parent class → department → organization. A person may only change start time, grace, late cutoff and working days ([[ADR-006 Custom timing per person]]).

## Attendance rate
(present + late) / (present + late + absent). Leave and cancelled sessions are not counted ([[ADR-010 Attendance percentage]]).
