# ADR-014: Kiosk "Not you? Undo" with an audit log

**Date:** 2026-11-28 · **Status:** Accepted (owner)

## Decision
- After a kiosk check-in, the result panel shows **Not you? Undo** for **10 seconds**.
- Undo cancels **only the check-in that was just created**, and only from the **same kiosk device and the same session**:
  - The kiosk response returns `attendanceId` and a one-time `undoToken`. The kiosk keeps them in memory for 10 s.
  - `POST /checkins/kiosk/undo { attendanceId, undoToken }` with the `x-kiosk-key` header. The server checks: the token matches, the row was created by the kiosk (method `KIOSK`), it is less than 10 s old, and it hasn't been changed since.
  - The server deletes the row and writes an **audit log** entry.
- After 10 seconds the kiosk cannot undo. Only a teacher (Manager of that class) or an admin can fix it, from the session roster.
- **Audit log:** a new `AuditLog` table (who / which kiosk, action, target attendance and user, before and after, time). V1 writes it for kiosk undo; manual changes can use it later.

## Why
- A person can type the wrong ID at the gate and mark someone else present. A short undo fixes that at once, but limits on time, device and session stop it being misused.
- Owner's words: "keep the kiosk 10-second 'Not you? Undo'. It should cancel only the just-created check-in from the same kiosk/session and write an audit log. After 10 seconds, only teacher/admin can fix it."

## Consequence
- New table `AuditLog` and one endpoint ([[04 Data Model]] D3). This is the first new table since Week 1, so it needs a migration.
