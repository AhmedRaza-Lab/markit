# ADR-009: Kiosk gate session

**Date:** 2026-11-25 · **Status:** Accepted

## Decision
- A kiosk check-in goes into the member's **LIVE class session** if there is one.
- Otherwise the server creates one **daily "gate" session** per group (`Session.isGate = true`, starts at the org day start). It does not count as "the" live session, so a teacher can still start a class for that group.
- A gate session is ended by an admin/manager, or automatically the next time the kiosk is used on a later day (auto-absent runs for its own date).
- The kiosk has no login: it sends the shared `KIOSK_KEY` (from `.env`) in the `x-kiosk-key` header. The page asks for the key once and keeps it in that computer's localStorage.

## Why
- Offices and gates have no teacher starting a session; attendance must still be recorded.
- A flag on Session is simpler than a new table.

## Consequence
- Not a real midnight job: stale gate sessions are closed lazily (next kiosk use). A scheduled job can come later.
- Kiosk looks a person up by ID code or personal QR token; if the same code exists in two organizations it answers 409 (V1 is single-organization in practice).
