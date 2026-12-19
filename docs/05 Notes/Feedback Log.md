# Feedback Log

Every piece of owner feedback or correction goes here, newest last. Read it with [[Session Handoff]] at the start of a new chat. Each entry: what was said, what it means, what was done.

## 2026-11-22
- "Keep replies concise." → short answers, read the Session Handoff first.
- Login redesign tried and reverted. → Login stays as originally designed in Figma ([[Design Audit]]).

## 2026-11-25
- "Do not ask until you complete what I give" / "do not stop until you complete the full week." → Work through a whole week of the roadmap without asking in between. Only stop for something unsafe or truly blocked.
- **"You don't follow purely what's Figma build. Note that all responses and feedback given are noted in the docs folder."** → The Figma file is the source of truth for every screen: layout, spacing, colours, components, wording. Before building or changing a page, open its Figma frame (`get_design_context` / screenshot) and match it. Do not invent my own layout. Any difference must be written down here with the reason. All owner feedback is logged in this file.
  - Status: Weeks 3–4 pages (live session, scan, kiosk, dashboard, attendance, reports, leave) were built from the roadmap text, **not** checked against Figma. A Figma comparison is in [[Figma Gap List]].
- **"the design needs to be polished way more like fima build that shit is totall different"** (word for word, typos kept) → The web app looks very different from the Figma file. Needs a full polish pass so every page looks like its Figma frame (spacing, type sizes, colours, icons, cards, tables). Plan: compare each built page with its frame, write the differences in [[Figma Gap List]], fix page by page.
  - Owner also asked that this feedback be written down in their own words and to be told where it is stored. Stored here: `docs/05 Notes/Feedback Log.md` (this file, the owner quotes are verbatim, not cleaned up).
- **"you don't have to build anything you just have to notice and document then"** (word for word) → Do NOT build or change code for the Figma differences now. Only notice them and write them down. Done: [[Figma Gap List]] (page-by-page differences, reference images in `figma-refs/`). The few code changes I had started were reverted. Building the polish happens only when the owner says so.
- Where the owner feedback is stored: this file (`docs/05 Notes/Feedback Log.md`); the differences: `docs/05 Notes/Figma Gap List.md`; images: `docs/05 Notes/figma-refs/`.

## 2026-11-28
- **"set up git in my project init git local branch just create main copy main and all feature have seprate branch"** (word for word) → Git set up locally: `main` with one first commit; every feature gets its own branch from `main` (e.g. `design/v1-spec`, `feature/<page>`). No remote yet.
- **"ok read doc folder inside every step is documented go there read all tell progress where we are all messup backend and frontend?"** (word for word) → Read all docs. Answer: backend and frontend are both complete for V1 (Roadmap 1–32) and both type-check. Nothing is broken. What is left: the Figma polish, the hand tests, the demo video.
- **Senior product designer brief** (summary: read every Figma page, frame, component and style; say what is unclear; ask only critical questions; plan sitemap, flows, screens, components, data and edge cases; full design of every screen with empty/loading/error/success, validation, search/filter/sort/pagination, bulk actions, permissions, responsive and accessibility; prioritise fast daily marking, "bulk mark all present, then change exceptions"; self-audit; output in 7 sections).
  - Answers given during planning: Figma is read through the **connector** (the owner connected it); the output is a **spec doc in docs/**; scope is **only the existing V1** (no notifications).
  - Done: [[00 Design Spec]] and the rest of `docs/06 Design/`.
- **"don't forget to document everything in docs add that in plan too"** (word for word) → Everything from this work is in `docs/`: the Figma inventory, all frame screenshots in `figma-refs/`, the spec, assumptions with a status, this log, the Dev Log and the Handoff. Nothing stays only in chat.
- **"dont commit will make new branch untill it's done we are not commiting to main fully now ."** (word for word) → No commits at all for now, and nothing goes to `main`. The work stays uncommitted on its own branch until it is done.
- **Answers to Q1–Q4** (owner's text, word for word):
  > Yes to all four.
  > 1. Keep Roster "Mark all present" mode. Teacher will change exceptions after that. Add save confirmation, counts, and unsaved-changes warning.
  > 2. Keep the class code random 6 characters for security. Use readable characters only, avoid confusing ones like 0/O and 1/I. DS-204 can stay as the class label, not the secret code.
  > 3. Yes, students/members on phones should get the bottom tab bar from Figma. Keep it simple: Home/QR, Scan, History, Profile.
  > 4. Yes, keep the kiosk 10-second "Not you? Undo". It should cancel only the just-created check-in from the same kiosk/session and write an audit log. After 10 seconds, only teacher/admin can fix it.

  → Recorded as [[ADR-011 Roster mark all present]], [[ADR-012 Class code and class label]], [[ADR-013 Member bottom tab bar]] and [[ADR-014 Kiosk undo and audit log]]; the spec is updated.
- **"skip the 6 task and let go make a plan make a branch for design specifically where you just design and lets go"** (word for word) → Skip step 6 (the demo video) for now. A new branch, `design/ui-polish`, holds **design work only** (frontend look, from the spec). Backend and API items (D1, D3, D18, D19…) wait for a separate branch. The plan is in [[Roadmap]] under "Design polish".
- **"tell him to use /frontend-design skill now and updated in plan"** (word for word, sent from a side session) → The `frontend-design` skill is loaded and used for all design work.
  - Picked the **Swiss** anchor, held inside the Figma tokens. The colours and font are kept, because Figma wins.
  - Rules: left-aligned type, hairline grids, one accent, tabular numbers. Signature: the register grid.
  - Content discipline: no fabricated data, samples labelled as samples.
  - Written in [[03 Components]] → "Visual direction" and [[02 Screens]]; added to the plan file and [[Roadmap]].
  - Code changed to match: tabular numbers in stat cards and tabs, left-aligned empty and error states, and `/ui-kit` says its data are samples.
  - The Figma kiosk name "Main Gate" is removed from the spec, because no kiosk name is stored.
- **Hosting question (side session): Hostinger Business web hosting.** The short answer from that session:
  - It works for Node.js + MySQL.
  - Each request is cut after 120 s, so the SSE live list should switch to polling.
  - Express should serve the built React app.
  - SSL is needed for the phone camera.
  - **No action now.** Decide later in an ADR (follows [[ADR-004 Local only for now]]).
- The owner asked to use the skills `/design`, `/design-sync` and `/design-consent`. They are not installed in this session. The Figma connector was used instead, and DesignSync is only for claude.ai/design projects.

Related: [[Roadmap]], [[Design Audit]]

## 2026-11-28 (night)
- **"I think the student full systemis not good the full page calender is not make sense at all leave requiest dashboard all are just shit rebuild with /frontend-design /design-skills:design-elevation /design:design-critique"** (word for word)
  - What it means: the student Home, History (calendar) and Leave screens are not useful. Critique them and rebuild them with the three design skills.
  - Done: calendar replaced by a class-days strip; the standing card says what the % means; Leave shows requests first. Details are in `Dev Log/2026-11-28.md` → "Student screens rebuilt after owner critique".
- **"make a demo user for testing student and admin share password so i can do the testing"** (word for word). Done: `npm run seed:testers` with `test.admin@markit.local`, `test.teacher@markit.local`, `TEST-001`, all with password `password123` (README).

## 2026-11-29
- **"There is a major flow issue in the app. Please rethink and propose a revised plan for MarkIt. make a seprate brach for this and do not commit to the main."** + the points (word for word, summarised by topic):
  - "On the admin/teacher side, the app shows a QR code for students to scan. This is wrong. The scanner should be entirely on the teacher/admin/kiosk side. Each student/member should have their own actual QR code on the student side. Students should be able to show their QR in the app and also print it as a QR card. The teacher/admin/kiosk scans the student QR and marks attendance."
  - Timing: "class start time, end time, arrival/check-in time, late threshold, grace period, and custom timings … Late automatically … timings per organization, department, group/class, and session."
  - Groups: "which student belongs to which class/group and which session is active … A student may belong to multiple groups/classes."
  - Scale: "physical scanners … thousands of classes … scalable schema for organizations, campuses, departments, groups/classes, students, teachers, sessions, schedules, scanner devices, attendance events, and audit logs."
  - Also asked for: work done so far, the status of Figma / docs / frontend / backend / database, blockers, next steps with dependencies, V1 vs V2, and a final checklist.
  - Done: branch `plan/scan-flow-rework` (not committed). Plan written: [[Revised Flow Plan]]; decision recorded as [[ADR-015 Staff scan student QR]] (proposed). No code changed.
- **"Accept proposals"** (2026-11-29) → All B1–B8 proposals in [[Revised Flow Plan]] accepted. Polish work committed on `design/ui-polish` (`8b0b6ca`), ADR-015 accepted, `main` untouched.

## 2026-11-29 (frontend cleanup)
- **"Take the MarkIt frontend cleanup to the next level. Review every page one by one. Do not only polish colors. Fix the structure, layout, components, spacing, hierarchy, and usability of each page."** (word for word, start of the `/impeccable` request) plus a 10-point checklist (page purpose in 5 seconds; layout; components; usefulness, "If it has no real use case, remove it"; "remove emoji badges completely"; tables; forms; responsive; states; one design system), the page order (Dashboard, Classes, Students, Teachers, QR Check-in, Attendance Records, Leave, Reports, Settings, Student Dashboard, Student QR, Student History) and a report after each page.
  - Done on branch `1.optimize-the-frontend-with-impeccable`, not committed. Details: `Dev Log/2026-11-29.md` → "Page-by-page UI cleanup".
  - The smile / frown icons inside status badges counted as emoji badges and were removed.
  - "Teachers" has no page in the app; flagged for the owner instead of building one.
- **"no write full backend plan.md file write everything that needs to be done and then give me a prompt to tell the next agent to perform that task. i mean the frontend anything that needs to be done has to be done all the things cover on this every major detailes i wanna finish this today"** (word for word) → Wrote [[Backend Plan]] (`docs/03 Plan/Backend Plan.md`): schema v2 with data migration, server libraries, every route the web calls (51), the scan algorithm, the remaining frontend work (Teachers page, mocks off, legacy removal, small gaps), seeds, order of work, definition of done, and the prompt for the next agent at the bottom. No code changed.

## 2026-11-29 (commit and Figma list)
- **"commit this and tell the figma screen which screen is necessary to add"** → Commit the scan-flow backend work on `backend/scan-flow`, and list the Figma screens still to be drawn (from [[Figma Gap List]]). Nothing drawn in Figma.
- **"is this a finish product"** (2026-11-29) → Answered: V1 is feature-complete locally, not ready for real users.
- **"save this responce to the section handoff file"** (2026-11-29) → Saved in [[Session Handoff]] → "Is it a finished product?".
- **"commit this"** (2026-11-29) → Commit the handoff and feedback notes.

## 2026-12-06
- **"This design (home page, dashboard, nav) is the design system for our whole product. Replace our current home page, dashboard, and nav with it."** (word for word) plus a 3-phase brief: analyse and write a design system document; build tokens, components, the dashboard and nav as an exact copy, on real data with the full backend; test on desktop and mobile; report and stop.
  - The export had one screen (admin Dashboard + sidebar) and **no docs folder**; "home page" was read as the `/` route (the dashboard for staff).
  - Done on branch `design/dashboard-redesign`, not committed. Details: `Dev Log/2026-12-06.md`, [[Dashboard Redesign Report]].
- **"but before make a commit"** (2026-12-06) → Committed the dashboard redesign as `5f7115e`, without `.env`, the backup or the tool folders.
- **"Apply our new design system to all remaining pages."** (word for word) plus: read the design system document and report first; list every page with its components and roles in batches; reuse tokens and components and add any new component to the document; keep all functionality; connect anything still on mock data; test each batch; document, recommend and wait.
  - Done, not committed. [[All Pages Redesign Report]]. Nothing was on mock data.

## 2026-12-08
- **"make a login page of frontend again i don't like current one spacing issue and more issues i see"** (word for word, with `/frontend-design`) → Login page rebuilt within Design System v2. Details: `Dev Log/2026-12-08.md`. Not committed.
- **"center this that create visual appealing"** (2026-12-08, on a screenshot with the headline and the © footer circled) → Below 1024 px the logo, framed headline, explainer line and footer are centred, and the form sits in a centred 480 px column. Desktop unchanged.

## 2026-12-13
- **"Fix all of the issues. … enhancing is what I need. The report section … too boring … just a flood of text … In the settings, the reports filter section is just not the way it can be. Just fix all of this, make a plan, and then fix all of this and just do it."** (word for word, start) with 7 marked elements: (1) Students table: highlighted borders "such as light teal", separate rows, better status badge; (2) sidebar "Not Occupying the full available space"; (3) leave cards 3 across on desktop with "see more"; (4) reports don't highlight what to act on; (5) Attendance filters too many / irrelevant; (6) Attendance list has no focus; (7) "Doesn't feel like someone designed the front end."
  - Done, not committed. Details: `Dev Log/2026-12-13.md`, [[06 Design System v2]] section 13. Item 2 was read as "use the sidebar's empty middle"; it now shows what is live.
- **"markit logo folder paste that into my project folder and replace the current logo with that logo … light and dark and different aspect ratio, login page home page everywhere use them … tab icon show favicon"** (2026-12-13) → Logo pack added to `apps/web/public`, one `Logo` component used in all 5 logo spots, favicon set. Details: `Dev Log/2026-12-13.md`.
- **"login page logo is not good it kind of stretch"** (2026-12-13) → Logo keeps its own width; larger on sign-in desktop.
- **"use the symbol logo for the collapsed sidebar"** (2026-12-13) → No collapsed mode existed; owner chose to add one. Desktop collapse to a 72 px rail with the white M symbol.

## 2026-12-19
- **"test full application before doing anything"** → Full walk-through as admin, teacher, student and kiosk; 4 issues found. Details: `Dev Log/2026-12-19.md`.
- **"Fix all four"** → W1–W4: kiosk letter keys, kiosk exit needs the device key, dashboard "Not yet" wording, report summary labels wrap. Not committed.
