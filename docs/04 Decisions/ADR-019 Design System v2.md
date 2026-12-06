# ADR-019 Design System v2

**Date:** 2026-12-06 · **Status:** Accepted (owner: "this design is the design system for our whole product")

## Context
The owner supplied a new dashboard design (exported, one screen). Its colours differ from [[03 Components]]: a dark blue
gradient sidebar, a canvas of `#EEF3FF`, and **Present shown in blue** (v1 used green).

## Decision
1. The v2 values ([[06 Design System v2]]) become the tokens in `index.css`. Where v1 and v2 disagree, v2 wins.
2. Attendance statuses use one set: Present blue, Late amber, Absent red, On leave cyan, Not yet slate. Green stays only
   for non-attendance success (toasts, Approved).
3. The attendance rate keeps [[ADR-010 Attendance percentage]]; the mock's formula (dividing by everyone expected) is not used.
4. A leave decision can be undone by the same reviewer within **10 minutes** (`POST /leaves/:id/undo`). Undoing an approval
   turns the rows it changed to LEAVE back into ABSENT (source `AUTO_ABSENT`).
5. On phones the sidebar stays a drawer (staff) and the bottom tab bar stays for members ([[ADR-013 Member bottom tab bar]]).

## Consequences
- Pages not yet rebuilt still mix v1 pieces (green Present dots in StatCard, the live roster and the member home).
- Undo cannot know a row's source before it became LEAVE, so it uses `AUTO_ABSENT`; a manual correction's history stays in the record.
