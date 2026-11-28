# ADR-005: No public signup — accounts are created by seed, then by admins

**Date:** 2026-11-25 · **Status:** Accepted · Replaces the signup part of the Auth slice (Roadmap Week 1, steps 3–4)

## Decision
- No `POST /auth/signup`, no Signup page, no "Create an organization" link.
- The first Organization + ADMIN user come from `npm run seed` (`apps/api/prisma/seed.ts`).
- Other users are added by an admin inside the app (Members, Week 2).
- Login page says "Need an account? Ask your administrator."

## Why
- The app runs locally for now; there is nobody who should create their own organization
- Public signup lets anyone create an organization and an ADMIN, which is a risk if the app is ever exposed
- Roles stay server-controlled: the client never sends `role` or `orgId`

## Consequence
- Forgot password stays V2 (admin resets a password), so "Remember me / Forgot password?" were removed from the Auth Figma page
- Figma Auth page now has 3 Login frames only (default, error, loading)
- No invites or join links either. Figma screen `11 · Onboarding – Invite team` was deleted (2026-11-25); admins add members from Members.
- Onboarding is now 2 steps: `01` use case → `10` organization details → "Finish setup" goes straight to the dashboard `03`. It runs as a first-login setup for the admin (build in Week 2).
