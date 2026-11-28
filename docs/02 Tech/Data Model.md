# Data Model (V1)

```mermaid
erDiagram
  Organization ||--o{ User : has
  Organization ||--o{ Group : has
  Group ||--o{ Membership : has
  User ||--o{ Membership : in
  Group ||--o{ Session : runs
  Session ||--o{ Attendance : records
  User ||--o{ Attendance : has
  User ||--o{ LeaveRequest : applies
```

| Table | Key fields |
|-------|-----------|
| **Organization** | id, name, type (SCHOOL/COLLEGE/OFFICE/OTHER), dayStart, lateAfterMinutes, workingDays |
| **User** | id, orgId, name, email, code (roll no. / employee ID, unique per org), passwordHash, role (ADMIN/MANAGER/MEMBER), qrToken, active, **dayStart?, lateAfterMinutes?, workingDays?** (custom timing, empty = use the Organization's) |
| **Group** | id, orgId, name (e.g. "BSCS 5th – A"), department |
| **Membership** | userId, groupId, isManager |
| **Session** | id, groupId, startedById, startsAt, endsAt, classCode, status (LIVE/ENDED) |
| **Attendance** | id, sessionId, userId, status (PRESENT/LATE/ABSENT/LEAVE), method (QR/CODE/KIOSK/MANUAL), checkedInAt — unique(sessionId, userId) |
| **LeaveRequest** | id, userId, type (SICK/CASUAL/ANNUAL/OTHER), fromDate, toDate, reason, fileUrl, status (PENDING/APPROVED/REJECTED), reviewedById |

## Custom timing
Present / Late is decided with the person's own `dayStart`, `lateAfterMinutes` and `workingDays` when they are set, otherwise the Organization's. Nullable columns on `User` keep it simple (no extra table). See [[ADR-006 Custom timing per person]].

## Rotating QR token
Don't store a QR per 30 seconds. Instead, the token is `HMAC(sessionId + timeWindow, SECRET)`, where `timeWindow = floor(now / 30s)`. The server accepts the current window and the previous one (for slow scans).

## Absent marking
When a session ends, every member of the group without an Attendance row gets one with `ABSENT` (or `LEAVE` if they have an approved leave for that date).
