# ADR-010: How attendance % is counted

**Date:** 2026-11-25 · **Status:** Accepted

## Decision
- A person has **one result per day**. If a day had several sessions, the best wins: Present > Late > Leave > Absent.
- **Percent** = (Present + Late days) / (Present + Late + Absent days). **Leave days are left out** (they count neither for nor against).
- A person under **75%** is marked **Short** (constant `SHORT_BELOW` in `lib/stats.ts`).
- Days with no session are not counted. Non-working days (the person's own timing, [[ADR-006 Custom timing per person]]) are shown grey in the register and never get an automatic Absent.
- Dashboard "today" counts are per attendance row (one per session); the "rate" is Present + Late out of Present + Late + Absent.
- Approving a leave request turns the person's existing ABSENT rows inside the dates into LEAVE. Sessions that end later read approved leave themselves (auto-absent).

## Why
- Simple to explain to a teacher and to check by hand; one helper feeds the dashboard, My attendance, the register and the Excel file, so the numbers always match.
- 75% is a common minimum-attendance rule in colleges; one constant makes it easy to change (a setting can come later).

## Consequence
- Late counts as attended. If a school wants late to count against the person, change `summarize()` in one place.
