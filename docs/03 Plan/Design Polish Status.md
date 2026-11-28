# Design Polish Status (recovery note)

Written 2026-11-28 while the polish steps P5–P11 were running in **4 parallel workers** (subagents) on the branch `design/ui-polish`. If the power goes out or the chat is lost, start from here. Nothing is committed ([[Git Workflow]]).

## How to resume after an outage
1. `git status` in the repo root shows every changed file. All the work is in the working folder, uncommitted, on `design/ui-polish`.
2. `cd apps/web; npx tsc -b`. Errors point at the step that was cut off (use the file → step table below).
3. Open each page in the browser (`npm.cmd run dev` at the repo root; log in as `teacher@markit.local` or `BSCS-21-001`, password `password123`) and compare it with its Figma screenshot in `docs/05 Notes/figma-refs/`.
4. If a step is half done, finish just that step's files (table below). Specs: [[02 Screens]], [[03 Components]] (Swiss style, no made-up data).

## Done before the workers started (checked in the browser)
| Step | What | Files |
|---|---|---|
| P1 | UI kit (tokens + shared components, `/ui-kit` preview page) | `index.css`, `components/{Icon,Button,StatusBadge,Avatar,StatCard,PageHeader,Card,Tabs,States,Toast,Modal}.tsx`, `pages/UiKit.tsx`, `main.tsx` |
| P2 | Sidebar to Figma, member bottom tab bar, minimal Profile | `components/{Sidebar,SvgIcon,MobileTabBar,AppLayout}.tsx`, `pages/Profile.tsx`, `App.tsx` |
| P3 | Dashboard (staff) | `pages/Home.tsx` (staff part), `pages/Members.tsx` (reads `?search=`) |
| P4 | Live session + Roster (draft, save bar, confirmation, unsaved warning) | `pages/TeacherCheckIn.tsx`, `components/LiveSession.tsx`, `components/live/{types.ts,QrPanel.tsx,Roster.tsx}` |
| P12 (part) | Past sessions list, 404 page, crash screen (error boundary), "Can't reach MarkIt" banner, session-expired → login | `pages/PastSessions.tsx`, `pages/NotFound.tsx`, `components/ErrorBoundary.tsx`, `components/AppLayout.tsx`, `lib/api.ts`, `auth/AuthContext.tsx`, `App.tsx` |

## The 4 workers (started 2026-11-28, evening)
Each worker may edit **only its own files**. Shared kit files, `App.tsx`, `index.css` and `lib/*` stay with the main session. The workers make no backend changes, no commits, no database writes, and don't use the browser.

| Worker | Steps | Screens (spec) | Its files | Status |
|---|---|---|---|---|
| W1 Member screens | P5 + P6 | S7 scan + results (Figma 08, 18, 19, 20); S5 member home (07); S15 history (09); S20 profile (27) | `pages/ScanCheckIn.tsx`, `pages/MyAttendance.tsx`, `pages/Profile.tsx`, the `MemberView` part of `pages/Home.tsx`, new `components/member/{ScanFrame,CheckinResult,RateCard,MonthCalendar,MemberHome}.tsx` | **done** (type-checks; not checked in a browser). Follow-up done by the main session: the member Home title is the greeting |
| W2 Members | P7 | S9 list, S10 add/edit drawer, S11 bulk upload, S12 QR card (Figma 13, 14) | `pages/Members.tsx`, `components/{MemberDrawer,ImportDrawer,QrCardDialog}.tsx`, new `components/members/{useFocusTrap.ts,Drawer,Fields,IdCard,RowMenu,ResetPasswordDialog,printQrCards.ts}` | **done** (tsc passes; not checked in a browser) |

**W2 notes.**
- **Left out (needs API D5/D6):** attendance % column, department, status filter, sort, bulk deactivate / add to class.
- **Also left out:** "Print all filtered" (prints the selected rows only); template and problem-row .xlsx downloads (no xlsx writer package).
- **Password rule** is 6+ characters, which is what the server allows. |
| W3 Reports + Leave | P8 + P9 | S16 reports register (04); S17 leave review (15) + Managers' "My leave" tab; S18 apply leave (23) | `pages/{Reports,Leave,LeaveReview,MyLeaves}.tsx`, new `components/reports/{register.ts,RegisterGrid,RegisterSummary}.tsx`, `components/leave/{leaveShared,ApplyLeaveForm,RequestCard}.tsx` | **done** (type-checks; not checked in a browser). The Managers' "My leave" tab was left out: `POST /leaves` only allows MEMBER (needs an API change). Follow-up done: `Modal` got a `success` (green) variant for Approve |
| W4 Kiosk + Settings + Login | P10 + P11 | S8 kiosk (05, no Undo until API D3); S19 settings (16, V1 tabs only), S13 classes; S2/S3 onboarding (01, 10); S1 login (Auth page) | `pages/{Kiosk,Settings,Onboarding,Login}.tsx`, `components/{CustomTimings,Groups,WorkingDays,AuthLayout,Input}.tsx`, new `components/kiosk/{Numpad,KioskResult,KioskTopBar}.tsx`, `components/settings/RolesCard.tsx` | **done** (tsc exit 0; not checked in a browser) |

**W4 notes.**
- **Left out:**
  - Kiosk: org name, "already marked at" time, inactive message, class vs gate, Undo (D3).
  - Login: separate inactive message (the API sends the same 401).
  - Settings: role counts and teacher names (no API for them).
  - Onboarding: departments as chips (the API takes one department string).
- **Known gaps:**
  - Login always goes to `/` after signing in, not back to the page you came from. Fixing it needs `state.from` in `App.tsx`.
  - Settings doesn't warn about unsaved changes on in-app navigation. That needs a data router; the browser's own tab-close warning does work. |

Rules every worker follows:
- Only real API data, nothing made up.
- Keep the existing API calls working.
- Every page has loading, error and empty states, toasts after saving, a phone layout, focus rings and aria labels.
- Finish with `npx tsc -b`.

**Note 2026-11-28 (late):** W2 and W4 were stopped when the session restarted, before they finished. Both were resumed with the same rules. Their partial work is on disk (uncommitted). If they stop again, run `npx tsc -b` to see what's unfinished. Known errors at the time: `components/kiosk/KioskResult.tsx` (`message` missing on `KioskOutcome`) and `pages/Members.tsx` line 195 (`MemberDrawer` props `orgName` and `isSelf`).

## After the workers (2026-11-28, late): ALL P1–P12 BUILT
- [x] All 4 reports read. Follow-ups done:
  - `Modal` `success` variant, used for Approve.
  - Member Home title is the greeting.
- [x] `npx tsc -b`: whole web app passes.
- [x] Browser check: every page loads with real data.
  - Student: Home, My attendance calendar, Scan (it showed "Camera is not available" and the code entry), Leave apply.
  - Teacher: Reports, Leave review.
  - Kiosk: the key screen.
- [ ] **Not checked in the browser:**
  - Admin: Members and Settings now checked with the test admin (`npm run seed:testers`). Still not clicked through: drawer, bulk upload, Onboarding.
  - Phone widths after the worker changes; a real camera scan; kiosk marking with a key; Excel export file.
- [x] Ticked P5–P12 in [[Roadmap]], noted in `Dev Log/2026-11-28.md`.
- [ ] Before merging to `main`:
  - Remove `/ui-kit`.
  - Do the admin browser check.
  - The owner says commit.
- **Dev servers:** added `.claude/launch.json` (`markit-dev`: root `npm run dev` with `PORT=4000` set, so the API does not take the preview's port 5173).

## Not in this branch (needs the backend branch, [[04 Data Model]])
D1 bulk roster save · D3 + D18 kiosk undo + AuditLog · D4 dashboard week / by class / absent list · D5–D6 member % and bulk actions · D8 member's own QR · D9–D13 leave extras · D14 member count · D16 kiosk accepts ID-card QR · D17 bulk QR · D19 remove `L` from class codes.

Related: [[Roadmap]], [[Session Handoff]], [[Git Workflow]]
