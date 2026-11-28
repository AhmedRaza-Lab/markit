# ADR-011: Roster mode with "Mark all present"

**Date:** 2026-11-28 · **Status:** Accepted (owner)

## Decision
- The live session page gets a **Roster** tab next to the QR tab ([[02 Screens]] S6). Past sessions (S14) use the same roster.
- **Mark all present** fills only members who have **no status yet**. It never overwrites a scan, a kiosk check-in, or an approved Leave.
- The teacher then changes the exceptions (Present / Late / Absent / Leave) per row, or for selected rows.
- Roster changes are a **draft** until the teacher presses **Save**:
  - A sticky bar shows the counts: "Present 41 · Late 2 · Absent 2 · Leave 0 · 3 unsaved changes".
  - **Save** opens a confirmation: "Save attendance for BSCS 5th – A? 41 Present, 2 Late, 2 Absent." with **Cancel** and **Save**.
  - Leaving the page, switching class, or ending the session with unsaved changes asks: "You have 3 unsaved changes. Save / Discard / Stay".
- Live QR scans still save at once (they come from students). If a scan arrives for a row the teacher has changed in the draft, the row shows a small "scanned 09:04" note, and the draft keeps the teacher's choice.
- A teacher's change to a scanned row is saved with method `MANUAL`.

## Why
- This is the fastest daily flow: most students are present, so the teacher only touches the few exceptions.
- Owner's words: "Keep Roster 'Mark all present' mode. Teacher will change exceptions after that. Add save confirmation, counts, and unsaved-changes warning."
- A draft plus Save avoids half-saved lists when the network drops, and it makes the confirmation meaningful.

## Consequence
- Needs one API: `POST /sessions/:id/manual-bulk` that saves many rows in one transaction ([[04 Data Model]] D1). The Undo toast (D2) is replaced by Discard before saving.
