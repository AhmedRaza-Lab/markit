# MarkIt — instructions for Claude Code

MarkIt is a general attendance system (school, college, office) with QR and ID check-in.

## Read before coding
- Scope: `docs/01 Product/MVP Scope.md` — build only V1 items; do not add V2 or "Not doing" features
- Data: `docs/02 Tech/Data Model.md`
- API: `docs/02 Tech/API Endpoints.md`
- Current tasks: `docs/03 Plan/Roadmap.md`
- Design: Figma https://www.figma.com/design/on0vNAQh8bBKWpo5ooTY5O

## Stack
Node.js + Express + TypeScript, Prisma + MySQL, Zod, React + Vite + Tailwind. No Docker; runs locally only for now, no deployment (hosting decided later). No public signup: the first admin comes from `npm run seed`. See `docs/02 Tech/Tech Stack.md`, `docs/04 Decisions/ADR-004 Local only for now.md` and `ADR-005 No public signup.md`.

## Rules
- I am learning: explain each new file in 2–3 lines and keep code simple and readable
- Small steps: one roadmap item at a time, then stop and show me how to test it
- Roles in code are only `ADMIN`, `MANAGER`, `MEMBER`; "Teacher/Student/Employee" are display labels
- Validate every request body with Zod; never trust the client for role or orgId
- No location/GPS features (see `docs/04 Decisions/ADR-001 No location check.md`)
- Colors and components follow Design System v3 from the logo (`docs/06 Design/07 Design System v3.md`, ADR-021): primary indigo #3A2FA0, Present green, Inter for text and Lexend for headings. Use the tokens in `apps/web/src/index.css`, never raw colours

## After finishing a task
1. Tick the item in `docs/03 Plan/Roadmap.md`
2. Add a short note to `docs/03 Plan/Dev Log/<today>.md`
3. If you made an important technical choice, add an ADR in `docs/04 Decisions/`
