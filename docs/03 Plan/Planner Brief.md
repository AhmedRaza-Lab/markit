# Planner Brief

For the planning Claude (Obsidian). Read this, then [[Session Handoff]], [[Roadmap]], [[MVP Scope]]. Updated 2026-11-25.

## State
- Runs **local only**, no deploy ([[ADR-004 Local only for now]])
- **No public signup, no invites**; first admin comes from the seed ([[ADR-005 No public signup]])
- Built: `apps/api` (login / logout / me, seed, tables Organization + User) and `apps/web` (Login + Home)
- Figma: Auth page (Login only), onboarding is 2 steps (`01` → `10` → dashboard `03`), Settings has a Custom timings card

## Decided today
- Custom timing per person = nullable `dayStart`, `lateAfterMinutes`, `workingDays` on `User`; empty = use the Organization's → [[ADR-006 Custom timing per person]]
- Scan screens and QR flow unchanged

## Plan these next (in this order, one at a time)
1. Rest of the Prisma schema from [[Data Model]], including the custom timing columns on User; extend the seed with 2 classes (Group + Membership)
2. Role middleware (ADMIN / MANAGER / MEMBER)
3. Sidebar layout from Figma components
4. Onboarding (2 steps) as first-login admin setup → Settings (Attendance rules + Custom timings) → Members

## Open questions for the planner
Answered (2026-11-25):
1. **Where to edit Custom timings?** Settings only (Attendance rules → Custom timings), as in [[ADR-006 Custom timing per person]] / Figma 16. The Members list only shows a small "Custom timing" label. One place = less code.
2. **Non-working day rule.** Each field falls back separately: `user.x ?? org.x`. If today is not in the person's effective `workingDays`: no auto-ABSENT, and a check-in counts as PRESENT (never LATE). Day start / late-after only apply on working days (implemented in Week 3).
3. **V2 leftovers in Figma Settings (Billing, SMS/WhatsApp).** Don't build them. In Figma move them to a `Parked (V2)` page so screen 16 matches V1.

## Rules (from `CLAUDE.md`)
- Build only V1; explain each new file in 2–3 lines; one roadmap item, then stop and show how to test
- Roles in code: `ADMIN`, `MANAGER`, `MEMBER`; Zod on every body; never trust the client for role or orgId
- After each task: tick [[Roadmap]], add a Dev Log note, add an ADR for important choices
