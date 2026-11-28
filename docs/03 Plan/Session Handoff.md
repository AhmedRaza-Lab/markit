# Session Handoff (temp)

Read this first when starting a new chat. Updated 2026-11-25. Overwrite it each session.

## Where we are
- Runs **locally only**, no deployment for now → [[ADR-004 Local only for now]]
- **No public signup** → [[ADR-005 No public signup]]. First admin comes from `npm run seed` (admin@markit.local, teacher@markit.local, students `BSCS-21-001`…`010`, password `password123`).
- `apps/api` (Express + Prisma + MySQL `markit`): auth, `orgs` (current, PATCH, onboarding), `groups` CRUD, `members` (list, add, edit, deactivate, reset password, timings, Excel import, QR). `requireRole` in `middleware/roles.ts`. All tables from [[Data Model]] exist; seed has 2 classes.
- `apps/web` (Vite + React + Tailwind): Login, sidebar layout (menu by role), Onboarding, Settings (attendance rules, custom timings, classes), Members (table, add/edit drawer, bulk upload, QR card). Other menu items are "Coming soon" placeholders.
- Roadmap steps 1–12 of the Schema → Members plan are done (see [[Roadmap]]). Seed org is not-onboarded: the first admin login shows onboarding.
- Figma: `Auth` page has 3 Login frames (default, error, loading). Original `02 · Login` link text updated; its role tabs remain (Auth page is the source of truth).
- Start both servers from the repo root: `npm.cmd run dev` (see `README.md`). Use `npm.cmd` if PowerShell blocks `npm`.
- The MySQL DB also has the owner's own account (M Ahmed Raza, org "Testing") from an early signup test. Left untouched.

## Figma changes 2026-11-25 (second round)
- Deleted `11 · Onboarding – Invite team`. Onboarding is 2 steps (`01` → `10`), "Finish setup" on `10` goes to dashboard `03`; stepper and "Step x of 2" labels updated.
- `16 · Settings`: new **Custom timings** card (per-person day start, late after, working days) → [[ADR-006 Custom timing per person]]
- Not touched: scan screens (07, 08, 12, 18–20). Still to review later: V2 leftovers in Settings (Billing tab, SMS/WhatsApp notifications).

## Next
0. **Owner feedback 2026-11-25:** the built pages look very different from Figma. Differences are documented in [[Figma Gap List]]; all feedback is in [[Feedback Log]] (both in `docs/05 Notes/`). Owner said: only notice and document, do not build until told. Always open the Figma frame before building a page.
1. **Weeks 1–4 are built** (Roadmap steps 1–32). Left for the owner: record the demo video from localhost (script in `README.md` → "Demo data and demo script"), and the hand tests in [[Pending Tests]] (camera on laptop and phone first).
2. Demo data: `npm run seed:demo` (after `npm run seed`). The database is currently clean (no sessions); run it before recording. To replace old data: `npm.cmd --prefix apps/api run seed:demo -- --reset`.
3. The seed admin is not onboarded: log in as admin once and finish onboarding before the demo.
4. Rules in [[ADR-010 Attendance percentage]]. Possible later ideas (not planned): leave file attachment, a scheduled midnight job for gate sessions, charts.
5. `.env` keys in `apps/api`: `QR_SECRET`, `KIOSK_KEY` (kiosk page asks for the key once at `/kiosk`).

## Notes
- Role comes from the server, never the client.
- Design audit → [[Design Audit]]. Don't restyle Login unless asked.
- Phone camera scan needs HTTPS or localhost (see ADR-008).

## Working rules
- Keep replies short.
- Explain each new file in 2–3 lines. Small steps, then stop and show how to test.
- After each task: tick [[Roadmap]], add a Dev Log note.

## Notes folder (2026-11-25)
I moved the notes into a new folder, `docs/05 Notes/`. There was no notes folder before, so I created one. If you meant a different folder, tell me which and I'll move them again.
`docs/05 Notes/` now holds:

* `Feedback Log.md`, with all your feedback word for word and what each message means.
* `Figma Gap List.md`, with the page-by-page differences between the built pages and Figma.
* `figma-refs/`, with the 12 Figma reference screenshots.
* `README.md`, an index page for the folder.

The `[[links]]` still work. I updated the saved paths in the notes and in my memory file, and added a link on `00 Home.md` and in the Session Handoff. I did not change any code.

Related: [[Progress Summary]], [[00 Home]]
