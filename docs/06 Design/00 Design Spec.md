# MarkIt Design Spec (V1)

Written 2026-11-28 from a full read of the Figma file ([[Figma Inventory]]) plus the docs. This spec is what both Figma and the code should follow. **Scope: V1 only** ([[MVP Scope]]). V2 items are named so they are not forgotten, but they are not designed here.

> **Updated 2026-11-29: new scan flow.** Every member has their own QR (**My QR**); teacher, admin and kiosk **scan it**. The rotating class QR, the class code and the student scan pages are gone from V1. Source of truth: [[Revised Flow Plan]] and [[ADR-015 Staff scan student QR]]. Where this file or the others still say "scan the class QR" or "class code", the new flow wins. Figma frames 08, 12 (QR panel), 18, 19, 20 are the old flow ([[Figma Gap List]]).

| Part | File |
|---|---|
| 1. Understanding | this file |
| 2. Questions / assumptions | this file |
| 3. Plan (sitemap, flows, screen list, edge cases) | [[01 Plan]] |
| 4. Screen specs | [[02 Screens]] |
| 5. Components and tokens | [[03 Components]] |
| 6. Data model | [[04 Data Model]] |
| 7. Final checklist | [[05 Checklist]] |
| Figma contents | [[Figma Inventory]] |

---

## 1. Understanding

### Product goal
Replace paper registers in schools, colleges and offices. A person is marked **Present / Late** when a teacher, admin or kiosk **scans their personal QR** (app or printed card), or when a teacher marks them in the Roster. The server decides Present or Late from layered timing policies ([[Data Model]]). Admins and teachers see who is in **today**, fix mistakes, approve leave, and export a **monthly register** to Excel. V1 is a demo for Upwork and for a first college. It runs on localhost ([[ADR-004 Local only for now]]).

**The main job:** a teacher takes attendance for 40–60 students in under a minute, at the start of every class, every day. Every design choice should make that faster.

### Users and roles
| Role in code | Label (College) | Label (School / Office / Other) | Main device | Main jobs |
|---|---|---|---|---|
| `ADMIN` | Admin | Admin | Laptop | Set up the org, add members, see everything, reports, settings |
| `MANAGER` | Teacher | Teacher / Manager / Manager | Laptop in class, sometimes a phone | Start a session, **scan members' QR**, mark exceptions, approve leave for own classes, own-class reports |
| `MEMBER` | Student | Student / Employee / Member | Phone | **Show My QR**, see own result and history, apply for leave |
| (none) | Kiosk | Kiosk | Tablet or PC at the gate | Scan members' QR (numpad fallback). It has no login; it uses its **own device key** from Settings → Devices |

Labels change with the org type; code only knows the 3 roles ([[Roles & Permissions]]). There is no public signup: the first admin comes from the seed ([[ADR-005 No public signup]]).

### Existing screens
- **Figma**: 27 frames. 20 are V1, 6 are V2 (17, 22, 24, 25, 26, plus most of 16), and 02 is outdated ([[Figma Inventory]]).
- **Built**: all V1 features work (Roadmap steps 1–32), but the pages **do not match Figma** ([[Figma Gap List]]).

### Design system (what Figma already has)
- **Brand:** blue #2563EB, navy ink #0B1530, background #F6F8FC.
- **Status colours:** green Present, orange Late, red Absent, teal Leave.
- **Type:** Inter, sizes 12–16 plus bigger titles.
- **Shape:** 4-pt spacing, radius 6/10/16.
- **Components:** button, input, status badge, stat card, sidebar, tab bar, toggle and about 45 icons.
- Detail in [[03 Components]].

### What is missing or unclear in Figma
1. **No empty, loading or error states** on any desktop screen (Design Audit already flagged this).
2. **No mobile layout** for admin and teacher screens (dashboard, members, reports, live session).
3. **No fast "mark everyone" flow.** The live session waits for QR scans; manual marking is "Mark a student manually", one person at a time.
4. **Kit gaps:** no table, pagination, tabs, select, modal, toast, drawer, avatar, skeleton or empty-state components.
5. **Teacher screens** are missing: teacher dashboard, "My classes", past sessions list, and a register for one class.
6. **Kiosk:** the camera is drawn, but scope says ID entry only. "Not you? Undo" has no API.
7. **Screens show data the model does not have:** subject, room, parent phone, logo, city, "valid till", leave balances, medical certificate, "2h ago".
8. **Settings** shows many V2 controls (SMS, WhatsApp, holidays, billing, check-out, minimum hours).
9. **Frame 02** still has Admin / Teacher / Member role tabs on Login; the Auth page removed them.
10. **No 404, no-permission, session-expired or server-down screens.**
11. **No focus states** on tabs, nav items or table rows.
12. **Contrast:** some screens still have hard-coded colours ([[Design Audit]]).

---

## 2. Questions and assumptions

Answered by the owner on 2026-11-28: output is a spec doc in `docs/`; **scope is current V1 only**, so there are no notifications; Figma is read through the connector.

**Status key**
- **Decided**: confirmed by the owner, or already in an ADR.
- **Assumed**: I picked a sensible default. Owner, please confirm or change it.
- **Open**: needs an answer before that part is built.

### Critical questions (all answered 2026-11-28: "Yes to all four")
| # | Question | Decision | Record |
|---|---|---|---|
| Q1 | Roster mode ("Mark all present", then change exceptions)? | **Decided yes.** Changes are a draft; **Save** with a confirmation and counts; unsaved-changes warning | [[ADR-011 Roster mark all present]] |
| Q2 | Class code style? | **Superseded 2026-11-29:** the secret class code is removed. `DS-204` stays as a display label (`ClassGroup.code`) | [[ADR-012 Class code and class label]], [[ADR-015 Staff scan student QR]] |
| Q3 | Bottom tab bar for members on phones? | **Decided yes:** Home · **My QR** · History · Profile (the "Scan" tab became "My QR" on 2026-11-29) | [[ADR-013 Member bottom tab bar]] |
| Q4 | Kiosk "Not you? Undo"? | **Decided yes:** 10 s, only the just-created check-in, same kiosk and session, written to an audit log. After that only a teacher or admin can fix it | [[ADR-014 Kiosk undo and audit log]] |

### Assumptions (labelled, no answer needed to continue)
| # | Area | Assumption | Status |
|---|---|---|---|
| A1 | Login | No role tabs; the server decides the role (Auth page, CLAUDE.md) | Decided |
| A2 | Login | No "Forgot password" link; the screen says "Need an account? Ask your administrator." The admin resets passwords | Decided (V1) |
| A3 | Attendance rules | Present before `dayStart + lateAfterMinutes`; after that Late; no row when the session ends means Absent; approved leave means Leave; non-working days are not counted ([[ADR-010 Attendance percentage]], [[ADR-006 Custom timing per person]]) | Decided |
| A4 | "Short" | Below 75 % = Short (red); 75 % or more = Regular (green) | Decided |
| A5 | Departments | **Changed 2026-11-29:** a real `Department` table; classes belong to one ([[Data Model]]) | Decided |
| A6 | Subject / room | Not stored. The session header shows class name, start time and teacher | Assumed |
| A7 | Data shown in Figma but not stored (parent phone, logo, city, "valid till", leave balance, certificate, approx. members) | Hidden in V1 and listed in [[04 Data Model]] as "not V1" | Assumed |
| A8 | Settings | V1 tabs: **Timing** (was Attendance rules), **Custom timings**, **Devices**, **Roles** (read-only). **Classes** moves to its own page. Notifications, Holidays, Billing, check-out and "QR refresh" are V2 and hidden. The Audit log is its own page ([[02 Screens]] S25) | Updated 2026-11-29 |
| A9 | Kiosk | **Changed 2026-11-29:** scanner-first (camera or USB scanner), numpad as fallback, own device key, Undo | Decided |
| A10 | Export | Excel only. PDF is V2 | Decided |
| A11 | Profile | Members see a read-only profile with their ID card QR. Change password stays admin-only in V1 | Assumed |
| A12 | Notifications | None in V1. The only "notification" is the red count badge on Leave requests | Decided (owner chose V1 scope) |
| A13 | Devices | Admin: laptop, 1280–1440 px. Teacher: laptop (projector for the QR) or phone in roster mode. Member: phone, 360–430 px. Kiosk: tablet landscape, 1024+ px | Assumed |
| A14 | Integrations | None in V1 (no SIS, no SMS, no SSO). Excel import and export are the only data exchange | Decided |
| A15 | Time zone | One org time zone (server local). No multi-zone | Assumed |
| A16 | Personal QR | **Changed 2026-11-29:** the QR is now the core of check-in. It is a `Credential`, shown on **My QR**, printed by the admin, and can be reissued. Staff scan it with a camera or a USB scanner | Decided |
| A17 | Time zone | `Organization.timezone` is stored (replaces A15's "server local") | Decided |

Related: [[Figma Gap List]], [[Feedback Log]], [[Design Audit]]
