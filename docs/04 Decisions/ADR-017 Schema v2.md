# ADR-017: Database schema v2 for the scan flow

**Date:** 2026-11-29 · **Status:** Accepted (built)

## Decision
- Two migrations, applied with `prisma migrate deploy` after being written by hand from `prisma migrate diff`, so each one **copies the old data before dropping old columns**:
  - `20261129000100_scan_flow_people`: Department (from `Group.department`), Enrollment (from Membership), Credential, `Organization.timezone`.
  - `20261129000200_scan_flow_attendance`: TimingPolicy, ScheduleSlot, Session fields, Attendance `source` / `lateByMin`, Correction, Device, ScanEvent, AuditLog.
- Card rows are created by `prisma/migrate-data.ts` (SQL cannot compute the token hash).
- IDs stay `Int`. The model name stays `Group`; the API calls it "class".
- `TimingPolicy.groupId` is `0` (not empty) for "all classes", because MySQL allows duplicate rows when a unique column is empty.
- A "today only" override is a `SESSION` TimingPolicy row, not a column on Session.
- Sessions are created **on demand** from the weekly slots (no nightly job in V1). Unique (class, slot, date) makes this safe to repeat.
- "Remove from class" sets `Enrollment.active = false`; nothing that history needs is deleted. A kiosk undo is the one exception: it deletes the record that scan wrote (the ScanEvent and audit line stay).
- Campus is not in the database (V2).

## Why
- The owner's rows had to survive: 46 sessions, 225 results and 16 memberships were kept.
- The old `Organization.dayStart / lateAfterMinutes / workingDays` stay because onboarding writes them; the app reads the ORG TimingPolicy.

## Consequences
- A backup from before the upgrade is in `apps/api/backups/` (not in git).
- On another computer: `npx prisma migrate deploy`, then `npx tsx prisma/migrate-data.ts`.
