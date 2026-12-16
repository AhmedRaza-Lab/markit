# ADR-020 Auto-end and midnight kiosk

**Date:** 2026-12-13 · **Status:** Accepted (owner asked: "first fix the gap")

## Context
[[MVP Scope]] listed auto-end of sessions as V2. In use, a forgotten live session blocked the next start of that class
("already live"), kept the dashboard showing "still open" and never marked the missing students absent.
The kiosk also looked only at today's date, so a class starting at 00:00 could not be scanned at 23:50, and a class still open after midnight could not be scanned at all.

## Decision
1. A live session ends by itself **15 minutes after its scan window closes** (end time + "closes after end" + 15 min).
   It ends the same way as a teacher's End: missing active students become Absent, approved leave becomes Leave.
2. It runs in two places: once a minute in the API process (`lib/autoEnd.ts`), and lazily before today's sessions are built and before a class is started, so it also works if the timer was not running.
3. Each auto-end writes an audit line `SESSION_AUTO_END` by "MarkIt" (Settings → Audit log: "Session ended by itself").
4. The kiosk looks at yesterday's and today's sessions, and after 20:00 also tomorrow's, and checks each session against its own date.

## Consequences
- The 15 minutes are fixed in code (`AUTO_END_AFTER_MIN`), not a setting yet.
- New enum value needs the migration `20261213000100_session_auto_end`.
- The teacher's "today" list still shows only today's sessions.
