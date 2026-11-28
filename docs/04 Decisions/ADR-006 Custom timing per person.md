# ADR-006: Custom timing per person

**Date:** 2026-11-25 · **Status:** Accepted

## Decision
- A person can have their own **day start**, **late after (minutes)** and **working days**. If empty, they follow the Organization's timing.
- Stored as three nullable columns on `User` (`dayStart`, `lateAfterMinutes`, `workingDays`), not a separate table.
- Admin sets it in Settings → Attendance rules → **Custom timings** (Figma screen 16: card with 2 sample people and "Add custom timing").

## Why
- Some people work a different shift (night staff, part-time teachers); with one org timing they would always show as Late or Absent
- Nullable columns are the simplest thing that works for a local V1; a shift table can come later if people need several shifts

## Consequence
- The Late/Absent logic (check-in service, auto-absent, reports) must read `user.x ?? organization.x`
- Each field falls back separately: `user.x ?? organization.x`
- Non-working day: if today is not in the person's effective `workingDays`, there is no auto-ABSENT, and a check-in counts as PRESENT (never LATE). Day start / late-after only apply on working days (implemented in Week 3)
- Prisma schema change comes with "rest of the Prisma schema" in the Roadmap (not built yet)
- Not included: several shifts per person, date-specific overrides
