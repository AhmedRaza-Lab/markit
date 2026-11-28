# Progress Summary

Where MarkIt stands. Updated 2026-11-28.

## Now (2026-11-28)
- **Code:** V1 is built end to end (Roadmap 1–32) in `apps/api` and `apps/web`. Both type-check.
- **Git:** `main` plus a branch per feature.
- **Design:** the full V1 spec is in [[00 Design Spec]]. The built pages still need the Figma polish ([[Figma Gap List]]).
- **Left:** owner answers Q1–Q4, the polish build (one screen per branch), the hand tests ([[Pending Tests]]) and the demo video.
- The sections below are the older history.

## Done
- Figma design: ~26 screens + component kit
- Docs vault: [[MVP Scope]], [[Roles & Permissions]], [[User Flows]], [[Data Model]], [[API Endpoints]]
- Decisions: [[ADR-001 No location check]], [[ADR-002 Web app first]], [[ADR-003 MySQL and Hostinger]]
- Stack finalized: see [[Tech Stack]]

## Stack at a glance
Node.js + Express + TypeScript · Prisma + **MySQL** · Zod · React + Vite + Tailwind · **local only** (no deploy for now) · no Docker. Folder layout in [[Folder Structure]].

## Code so far (2026-11-25)
- `apps/api`: login / logout / me, seed script, MySQL tables Organization + User
- `apps/web`: Login page + Home page
- No public signup ([[ADR-005 No public signup]]); runs locally ([[ADR-004 Local only for now]])
- Next: rest of Week 1 in the [[Roadmap]]

## Figma screens skipped in V1 (they belong to V2)
17 Office dashboard (check-out), 24 Employee home (check-out), 22 Offline, 25 and 26 Forgot password (OTP).

Back to [[00 Home]].
