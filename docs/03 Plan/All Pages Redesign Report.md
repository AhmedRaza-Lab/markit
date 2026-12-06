# All Pages Redesign Report (2026-12-06)

Second pass of [[06 Design System v2]] (first pass: [[Dashboard Redesign Report]]). Branch `design/dashboard-redesign`.
The first pass is committed (`5f7115e`); **this pass is not committed yet.**

## 1. Pages, roles and batches
| Batch | Page (route) | Roles | Main components |
|---|---|---|---|
| 1 | Today (`/today`) | Admin, Teacher | session cards, StartSessionDialog, Modal, EmptyState |
| 1 | Live session (`/today/:id`) | Admin, Teacher | StatGroup, Tabs, ScannerPanel (ScanFrame, WedgeInput, ScanResultCard, RecentScans), live Roster, Modal |
| 1 | Session records (`/attendance/:id`) | Admin, Teacher | Chip filters, DataTable, RecordDrawer, CorrectionModal, BulkBar |
| 2 | Student home (`/`) | Student | MemberHome (My QR card, Today, Recent classes, Leave row), RateCard, RegisterStrip |
| 2 | My QR (`/my-qr`) | Student | QrDisplay, IdCard, Buttons |
| 2 | History (`/attendance`) | Student | RateCard, RegisterStrip, Chip filters |
| 2 | Leave (`/leave`) | Student (apply), Teacher (both tabs) | ApplyLeaveForm, MyLeaves list, Tabs |
| 2 | Phone tab bar | Student | MobileTabBar |
| 3 | Attendance list (`/attendance`) | Admin, Teacher | FilterBar, DateRangePicker, DataTable, Pagination, RateBadge |
| 3 | Reports (`/reports/:type`) | Admin, Teacher | Tabs, FilterBar, StatGroup, ranked lists, DataTable, RegisterGrid |
| 4 | Classes (`/classes`) | Admin, Teacher | FilterBar, DataTable, BulkBar, RowMenu, ClassDrawer |
| 4 | Class detail (`/classes/:id/:tab`) | Admin, Teacher | Tabs, StatGroup, ScheduleTab, StudentsTab, TimingPanel / Editor / Timeline, MiscTabs |
| 4 | Students (`/members`) | Admin | FilterBar, DataTable, BulkBar, StudentDrawer, ImportDrawer, RowMenu |
| 4 | Teachers (`/teachers`) | Admin | FilterBar, DataTable, TeacherDrawer, RowMenu |
| 5 | Leave review (`/leave`) | Admin, Teacher | Tabs (pill), RequestCard, Modal |
| 5 | Settings (`/settings/:tab`) | Admin | Tabs, TimingPanel, DepartmentsTab, DevicesTab, RolesCard, AuditTab |
| 5 | Profile (`/profile`) | All | Avatar, RateCard (student), link rows |
| 5 | Onboarding (`/onboarding`) | New admin | stepper, Card, form fields, WorkingDays |
| 5 | Login (`/login`) | Logged out | AuthLayout, Input |
| 5 | Kiosk (`/kiosk`) | Device | KioskTopBar, Numpad, KioskResult |
| 5 | 404 | All | Card, EmptyState |

## 2. What changed
- **Shared components (every page):** StatCard/StatGroup, Tabs, DataTable, FilterBar + DateRangePicker, Pagination, Modal, Drawer, Toast, States, RowMenu, form fields (via tokens), focus ring, white panels get the v2 card shadow, links use `#1D4ED8`.
- **Status colours everywhere:** Present is blue (scan result, kiosk, live roster, register strip and grid, record drawer, timing timeline, KPI cards). "Already marked" moved to slate so it never looks like Present.
- **New component:** `ds/RateBadge.tsx` (attendance %, red under 75%). Used in Reports, Attendance list.
- **Pages:** dark "selected" pills replaced by v2 chips (Session records, History, Reports view switch); student "This month" is a blue hero; Today session cards and the live session follow the dashboard look; login, onboarding and kiosk use the v2 logo; login side panel uses the nav gradient.
- 66 files changed (one new). Details per component: [[06 Design System v2]] section 12.

## 3. Backend and data
- **No backend change, no database change, no migration** in this pass.
- **Mock data:** none in use. `VITE_USE_MOCKS=false`; every page already calls the real API. The only import from `mocks/` left in a page is a constant list (`PERSON_KEYS` in `MiscTabs.tsx`), not data.
- No feature was removed.

## 4. Tests
- `npx tsc -b` and `vite build` (web), `npx tsc --noEmit` (api), `oxlint`: pass (only the old warnings).
- Browser on the real database, test organization, desktop 1440 px and phone 375 px (no sideways scroll on any page checked):

| Batch | Checked |
|---|---|
| 1 | Today list; live session: KPIs, Scanner tab, Roster tab, set a status (draft) → unsaved bar → **Discard** (nothing saved); records table with chip filters; phone layout |
| 2 | As a student: home (hero, strip, today), History (chips), Leave form, My QR; phone home + tab bar |
| 3 | Attendance list, Reports overview / by student / register grid with real November data; phone overview |
| 4 | Classes list, class overview and Timing tab, Students (desktop + phone cards), Teachers, Add-student drawer opened and closed without saving |
| 5 | Leave review, Settings → Devices and Audit log, Profile, 404, kiosk setup screen, login (wrong password shows the error, right password signs in) |

## 5. Known issues and what was not tested
| Item | Note |
|---|---|
| Onboarding | Not opened: it only shows for an admin whose organization is not set up. Testing it needs a new organization (a data change), so I didn't. |
| Kiosk scanning screen | Only the setup screen was checked. Entering the test device key would update the device record. |
| Saving actions | I didn't save roster changes, corrections, new students, classes or devices, to keep your data unchanged. They use the same API calls as before. Only the styles changed. |
| Printing | ID card and register print layouts not printed. The ID card keeps solid blue on purpose. |
| Real phone, Safari, Firefox, screen reader | Not tested (phone size only emulated in the browser). |
| Console errors | Only the deliberate checks (student calling admin routes → 403, wrong password → 401, bad undo → 409/400/404). |
| Green in places | Kept on purpose for non-attendance success (ADR-019). |
| Test data from the first pass | Session 216 "Test Class" is still LIVE; Sara Ahmed's leave request (7–8 Dec) is still pending. |
| Staged before this work | `apps/api/.env` and a database backup `.sql` are staged on this branch (they were staged on `main` before). `apps/api/.gitignore` ignores both, so someone added them on purpose with force. **Don't commit them.** |

## 6. Recommended next steps
1. Click through the app yourself (all three roles) and tell me what to change.
2. Commit this pass (without `.env` and the backup), then merge `design/dashboard-redesign` into `main`.
3. Hand tests still open from V1: phone camera, USB scanner, printing ([[Pending Tests]]). Add onboarding and the kiosk scanning screen to that list.
4. Update the Figma file to match v2 (it still shows v1 colours), so design and code agree again.
