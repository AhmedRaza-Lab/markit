# Dashboard Redesign Report (2026-12-06)

Branch `design/dashboard-redesign` (from `main`). **Nothing committed.** Design spec: [[06 Design System v2]]. Decision: [[ADR-019 Design System v2]].

## 1. What the design folder contained
- `Main.dc.html`: one interactive 1440 × 1180 artboard, the **admin Dashboard with the sidebar nav**, built on mock data.
- `canvas.json`, `README.md`, `_runtime/` (viewer only).
- **No `docs` folder, no mobile artboard, no member or other screens.** "Home page" was read as the `/` route, which is the dashboard for admins and teachers.

## 2. Files changed

### Backend (`apps/api`)
| File | Change |
|---|---|
| `src/modules/dashboard/routes.ts` | `/dashboard/v2` also returns `roster` (everyone in today's started sessions: Present, Late, Absent, On leave, Not yet; max 500). New `GET /dashboard/trend?days=7\|30` (daily rate, ADR-010 rule, Zod-checked). |
| `src/modules/leaves/service.ts` | New `undoReview`: same reviewer, within 10 minutes, back to PENDING; undoing an approval turns its LEAVE rows back to ABSENT. |
| `src/modules/leaves/routes.ts` | New `POST /leaves/:id/undo` (ADMIN, MANAGER). |

**Database:** no schema change, no migration, no data deleted.

### Frontend (`apps/web/src`)
| File | Change |
|---|---|
| `index.css` | v2 tokens (colours, status set, shadows), nav and hero gradients, focus ring, lift and bar motion (off for reduced motion) |
| `components/ds/icons.tsx` | **New.** The design's line icons |
| `components/ds/status.ts` | **New.** The five statuses: label, dot colour, hero bar colour |
| `components/ds/Controls.tsx` | **New.** KpiCard (filter button), Chip, Segmented |
| `components/ds/HeroRate.tsx` | **New.** Blue hero: rate, target gap, stacked bar, legend |
| `components/ds/TrendChart.tsx` | **New.** 7 / 30 day bars, target line, hover / focus readout |
| `components/Sidebar.tsx` | Rebuilt: gradient, org card, white badge, user card with sign out |
| `components/AppLayout.tsx` | Phone top bar in the nav gradient |
| `components/Card.tsx`, `Button.tsx`, `StatusBadge.tsx`, `Avatar.tsx`, `PageHeader.tsx` | Restyled to v2 (same props, plus `size`, `tone`, `text`, `buttonClass`) |
| `pages/StaffDashboard.tsx` | Rebuilt as the design, on real data |
| `api/contracts.ts`, `api/endpoints/reports.ts` | `RosterLine`, `DashboardTrend`, `dashboardTrend()` |
| `mocks/handlers.ts` | Empty `roster` so the (unused) mock still compiles |

### Docs
[[06 Design System v2]], this report, [[ADR-019 Design System v2]], Roadmap, Dev Log 2026-12-06, Feedback Log.

## 3. What every element is wired to
| Element | Real data / action |
|---|---|
| Today's sessions (header) | → `/today` |
| Needs attention (only when something does) | `/dashboard/v2` `attention` → Open session / Start / View class |
| Hero rate, bar, legend | `summary` (ADR-010 rate; "—" when nobody is marked) |
| 5 KPI cards | `summary`; click filters the roster, click again clears |
| Attendance trend | `GET /dashboard/trend`, 7 / 30 days, hover or keyboard focus |
| Today's roster + chips | `roster`; each row opens its session; View all → `/today` |
| Active sessions | live sessions with check-in progress → session; empty → Start a session (`/today`) |
| Leave requests | `GET /leaves?status=PENDING`; Approve / Decline → API; Undo → `POST /leaves/:id/undo`; Review all → `/leave`; sidebar badge updates |
| Scanners (admin) | devices online / not seen lately; Manage devices → `/settings/devices`; Open kiosk → `/kiosk` (new tab) |
| My day (teacher, instead of Scanners) | today's classes with Start / Open / Records |
| Sidebar | role-filtered menu, pending-leave badge, profile link, sign out |
| Auto refresh | dashboard and trend reload quietly every 60 s |

## 4. Setup
Nothing new. Same as before: `npm.cmd run dev` from the root (API 4000, web 5173). Logins are in `README.md`.

## 5. Tests done
- `npx tsc --noEmit` (api), `npx tsc -b` and `vite build` (web), `timing.test.ts`: all pass.
- Browser, real database, test organization:
  - **Admin:** empty day, then a started session with Present, Late and Not yet; hero, KPIs, KPI filter, chips, 7 / 30 day trend with real history, hover readout, approve → undo (request and badge come back).
  - **Teacher:** role-filtered nav ("My classes"), My day.
  - **Student:** member nav (Home, My QR, History, Leave); `/dashboard/v2` and undo answer 403.
  - **Guards:** undo on a pending request → 409, bad id → 400, unknown id → 404, bad `days` → 400.
  - **Desktop 1440 px** compared against the design; **phone 375 px**: no sideways scroll, KPIs two per row, drawer menu works.
  - Other pages opened (live session, leave review, history) still work.

**Test data left in the test organization:** session 216 "Test Class" started and still LIVE (Bilal Present, Hina Late, with corrections reading "Dashboard redesign test"), and a pending leave request from Sara Ahmed for 7–8 Dec. End the session and decide the request from the app when you like.

## 6. Known issues and differences from the design
| Item | Note |
|---|---|
| Rate formula | Kept ADR-010 ((present + late) / (present + late + absent)), not the mock's. |
| Needs attention, My day | Kept from v1 (not drawn in the design). |
| Phone layout | Not in the design. Kept the drawer and the member tab bar. KPIs pair up under 640 px. |
| Undo source | Undoing an approval sets rows back to ABSENT with source `AUTO_ABSENT` (the source before LEAVE is not stored). |
| Target 75% | Fixed, as in the design; per-class targets are not shown here. |
| Roster | Shows 8 rows, then "Showing 8 of N"; full lists are on the session pages. |
| Mixed styles elsewhere | Pages not rebuilt still use some v1 pieces (green Present dots in StatCard, the live roster and the member home). |
| Not tested | Screen reader, real phone (only emulated), Safari / Firefox. |
| Staged on `main` before this work | `apps/api/.env` and a database backup `.sql` are staged. **Do not commit them** (secrets and data). |

## 7. Remaining pages and plan
They already get the v2 nav, colours, cards, buttons, badges and titles. Each still needs a pass to use v2 layouts and components:

| Order | Pages | What to do |
|---|---|---|
| 1 | Today, Session live (scanner + roster), Session records | Status colours (blue Present) in the live roster and StatCard; v2 KPI cards; chips for roster filters |
| 2 | Member Home, My QR, History, member Leave | v2 hero for "this month"; status strip in v2 colours |
| 3 | Attendance list, Reports | Segmented range control, v2 trend chart reused in Reports overview |
| 4 | Classes, Class detail tabs, Students, Teachers | Tables with v2 row hover, chips, outline buttons |
| 5 | Leave review, Settings tabs, Profile, Onboarding, Login | Request cards like the dashboard; login panel in the hero gradient |
| 6 | Kiosk, 404 | Kiosk keeps its dark full-screen look with v2 status colours |

Approach per page: map each block to a v2 component, replace v1 one-offs, check desktop and 375 px, then tick it in the Roadmap.

## 8. Recommendation
1. Review the dashboard in the browser and say what to change.
2. Then do **order 1** (Today and the live session), because the blue / green Present mix is most visible there.
3. Commit when you are happy (without `.env` and the backup).
