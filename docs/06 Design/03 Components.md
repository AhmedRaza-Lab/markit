# 5. Components and tokens

Part of [[00 Design Spec]]. Tokens come from Figma ([[Figma Inventory]]). In code they live in `apps/web/src/index.css` as Tailwind theme variables, **with the same names** (`--color-primary` …), so Figma and code are one system.

## Visual direction (frontend-design skill, 2026-11-28)
The owner asked for the `frontend-design` skill to be used. The skill picks one of 8 "anchors" (each a fixed style with its own colours and fonts) and holds to it.

- **Anchor: Swiss.** It is the only anchor that fits the Figma file, which is white and near-white surfaces, one sans family, one blue accent, flat 1 px borders and data in grids. Industrial, Aurora and the rest would replace the brand, and the owner's rule is that **Figma wins** (CLAUDE.md: primary #2563EB, Inter).
- **Why Swiss over the "safe SaaS" look:** the built pages look generic because every surface is the same soft card. Swiss gives them a reason for their shape: a strict grid, hairline rules and numbers used as the main visual element.
- **Kept from Figma, not taken from the skill's Swiss tokens:**
  - **Inter** instead of Helvetica / Söhne.
  - **#2563EB** instead of Klein blue #002FA7.
  - The `bg` #F6F8FC.
  - The brand gradient in its 3 places (owner-approved in the [[Design Audit]]).
  These are the owner's tokens, so they stay. Everything else follows Swiss.
- **What Swiss means in MarkIt:**
  - Left-aligned type and asymmetric layouts. Page titles, card titles, empty and error states are all left-aligned. The only exceptions are the Figma frames that are centred on purpose: Login form, Onboarding title, scan results, kiosk result.
  - **Structure by 1 px hairline rules** (`border` #E3E8F2) and an 8-column / 12-column grid, not by shadows. Shadows exist only on overlays.
  - **One accent, used deliberately.** Primary blue marks the action and the current place, nothing else. Green, orange, red and teal are status meanings only, never decoration.
  - **Numbers as composition.** Every number uses `tabular-nums`. The big numbers are the visual anchors of their screens: attendance %, today's counts, "32 / 45", the register %.
- **Differentiator (the one memorable move):** **the register grid as the signature.** Wherever attendance is shown (dashboard week, roster, history calendar, monthly register), it is the same hairline grid of square status cells with a letter (P / L / A / Lv), and the big tabular % sits at the row's end. A user who has seen one screen recognises the others.

### Content discipline (from the skill; applies to every screen)
- **No fabricated data.** Real screens show only data from the API. If a value doesn't exist yet (for example, the week chart before API D4), the slot is empty or shows "—". It never shows invented numbers.
- **Sample data must read as sample.** Names such as "Ali Raza" and numbers such as "1,872" in this spec and on `/ui-kit` are Figma samples for layout only. `/ui-kit` says so on the page.
- **Standard copy for standard actions:** "Save changes", "Cancel", "Next", "Log out", "Try again". No themed wording.
- **No filler labels:** no upper-case kickers or eyebrows that add no information (the Figma "STEP 1 OF 2" eyebrow is dropped, since the stepper already says it).
- **Real icons only:** the Figma line icon set. No emoji and no unicode symbols (✓, ▣, →) as icons.
- **Plain, serious tone:** no jokes and no cute subcopy on attendance, leave or error screens.

## Tokens

### Colour (use the tokens, never raw hex in components)
| Role | Token | Hex | Use |
|---|---|---|---|
| Brand | `primary` / `primary-strong` / `primary-subtle` | #2563EB / #1D4ED8 / #EFF6FF | primary buttons, links, active nav, selected |
| Brand deep | `brand-950` / `brand-800` | #0B1B4D / #1E3A8A | gradient end, scan screen, drawer backdrop tint |
| Page | `bg` | #F6F8FC | app background |
| Surface | `surface` / `surface-muted` | #FFFFFF / #EEF2F9 | cards, tables / chips, numpad keys, table head |
| Lines | `border` / `border-strong` | #E3E8F2 / #C9D2E3 | cards, dividers / inputs |
| Text | `text` / `text-muted` / `text-subtle` | #0B1530 / #5A6785 / #8A94AD | main / secondary / placeholder only |
| Present | `success` / `success-subtle` | #15803D / #E8F7EE | |
| Late | `warning` / `warning-subtle` | #B45309 / #FEF3E2 | |
| Absent, errors | `danger` / `danger-subtle` | #B91C1C / #FDECEC | |
| Leave | `leave` / `leave-subtle` | #0E7C7B / #E6F4F3 | never primary blue |

**Gradient (3 places only):** `linear-gradient(135deg, #2563EB 0%, #1E3A8A 65%, #0B1B4D 100%)` on the Login brand panel, the member Today card and the dashboard Attendance-rate card ([[Design Audit]]).

**Avatar tints** (initials, the colour picked by a hash of the user id): blue, green, orange, purple, red, sky. Each uses a subtle background with strong text, for 4.5:1 contrast.

### Type (Inter; headings get letter-spacing −2 %)
| Token | Size/weight/line | Use |
|---|---|---|
| `display` | 32 / 700 / 120% | stat numbers, kiosk result |
| `h1` | 28 / 700 / 125% | page title |
| `h2` | 20 / 600 / 130% | card title on mobile, dialog title |
| `title` | 16 / 600 / 130% | card title |
| `body` / `body-medium` / `body-strong` | 14 / 400·500·600 / 150% | everything else |
| `small` / `small-strong` | 13 / 500·600 / 145% | table cells, helper text |
| `caption` | 12 / 400·500 / 140% | meta, badges |
| `overline` | 12 / 600 / 140%, upper case | table headers only |

### Space, size, radius, elevation
- **Spacing:** 4-pt scale. The tokens are `space-1`…`space-16` = 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.
- **Card padding:** 24 (desktop), 16 (phone). **Gap between cards:** 24 / 16.
- **Page padding:** 32 / 16. Content is at most 1280 px wide; the sidebar is 248 px.
- **Radius:** `sm` 6 (badges, chips) · `md` 10 (buttons, inputs) · `lg` 16 (cards, drawers, sheets) · `full` (avatars, pills).
- **Elevation:** flat by default (1 px border).
  - `shadow-overlay` = `0 8px 24px rgba(11,21,48,.12)`, for dropdowns, drawers, modals and toasts only.
- **Heights:** buttons and inputs 40 (desktop), 44 (phone); table row 56; sidebar item 40.
- **Breakpoints:** `sm` 640 · `md` 768 · `lg` 1024 · `xl` 1280.
- **Motion:** 150 ms ease-out for hover and press; 200 ms for drawers and sheets. None with `prefers-reduced-motion`.

## Components
Every interactive component has these states: default, hover, **focus-visible** (2 px white + 2 px primary ring), active/pressed, disabled (40 % opacity, `aria-disabled`) and, where it applies, loading and error. "In Figma" means it is already in the kit (`1:2`).

| # | Component | Variants | Notes | In Figma |
|---|---|---|---|---|
| 1 | **Button** | primary · secondary · ghost · danger · success (Approve) × md / lg × icon-left / icon-only | Loading: spinner + verb-ing text ("Saving…"), same width. Icon-only needs `aria-label` | ✅ (primary, secondary) |
| 2 | **Input** | text · password (show/hide) · search (icon, clear ×) · number · time · date | Label above; helper or error below (danger + icon); `aria-invalid` | ✅ |
| 3 | **Select** | single · with search (for long lists) | Native `<select>` on phones | ➕ new |
| 4 | **Segmented control** | 2–4 options; compact status version (P / L / A / Lv) | `radiogroup`; status version uses the status colours when selected | ➕ new (drawn in 14, 23) |
| 5 | **Toggle** | on / off / disabled | `role="switch"` | ✅ |
| 6 | **Checkbox** | unchecked · checked · indeterminate | Table select-all uses indeterminate | ➕ new (drawn in 13) |
| 7 | **Chip** | filter (navy `text` fill when active) · removable (class / department) · count | | ➕ new |
| 8 | **Status badge** | Present · Late · Absent · Leave · (neutral) Not yet | Icon + word + 1 px border + tint; never colour alone | ✅ |
| 9 | **Tag** | Role (Student blue, Teacher purple, Admin navy) · Active / Inactive · Leave type · Regular / Short | Small, radius 6 | ➕ new |
| 10 | **Avatar** | 24 / 32 / 40 / 72 · initials · stacked group | Hash colour | ➕ new |
| 11 | **Stat card** | default · lead (gradient) · compact (mobile tile) | Icon square, label, display number, note (green / red / muted) | ✅ |
| 12 | **Card** | default · with header (icon + title + subtitle + action) | | partly |
| 13 | **Page header** | title · subtitle lines · actions | Actions collapse to a ⋯ menu on phones | ➕ new |
| 14 | **Tabs** | underline (page) · pill with count (Leave, Dashboard table) | `tablist`, arrow keys | ➕ new |
| 15 | **Table** | default · selectable · sortable · sticky header and first column · row ⋯ menu | Phones: card list | ➕ new |
| 16 | **Pagination** | numbers + ellipsis + prev / next · "Showing 1–20 of N" | | ➕ new |
| 17 | **Bulk action bar** | sticky bottom (phone) / above the table (desktop) | "12 selected", actions, **Clear** | ➕ new |
| 18 | **Drawer** | right 480 px · full screen on phones | Focus trap, Esc, unsaved-changes guard | ➕ new (drawn in 14) |
| 19 | **Modal / confirm** | default · danger | Title states the action; body states the result; danger focuses Cancel | ➕ new |
| 20 | **Bottom sheet** (mobile) | result · form | Drag handle, Esc / back closes | ➕ new (drawn in 08, 19, 20) |
| 21 | **Toast** | success · error · info · with action (Undo) | 4 s (with action 10 s); `aria-live`; max 3 stacked | ➕ new |
| 22 | **Banner** | info · warning · error (top of page) | Non-working day, server down | ➕ new |
| 23 | **Empty state** | icon, title, help, action | | ➕ new |
| 24 | **Skeleton** | line · card · table rows · grid | Shows after 300 ms | ➕ new |
| 25 | **Error card** | inline | Icon, title, reason, **Try again** | ➕ new |
| 26 | **Sidebar** | expanded 248 · collapsed 72 · mobile drawer | Org card with member count; red count badge; user card with role | ✅ |
| 27 | **Mobile tab bar** | 4 items, active blue | Member only, < 768 px | ✅ |
| 28 | **Progress bar** | success · danger · primary (QR countdown) | `role="progressbar"` | ➕ new |
| 29 | **Bar chart** | vertical (week) · horizontal (by class) | % labels on the bars; hidden data table for screen readers | ➕ new (drawn in 03) |
| 30 | **Calendar month** | day cell × status + today ring + non-working grey | History, leave picker | ➕ new (drawn in 09) |
| 31 | **Register grid** | P / A / L / Lv cells, sticky name column | Reports | ➕ new (drawn in 04) |
| 32 | **QR box** | personal (static) QR on My QR, Home, ID card. The rotating QR was removed (2026-11-29) | | ➕ new |
| 33 | ~~Class code display~~ | removed with the class code ([[ADR-015 Staff scan student QR]]) | | ✖ removed |
| 34 | **Numpad** | 1–9, Clear, 0, ⌫; 72 px keys | Kiosk | ➕ new (drawn in 05) |
| 35 | **Roster row** | avatar, name, ID, time, method icon, status segmented control, checkbox; locked state | The fast-marking core | ➕ new |
| 36 | **Stepper** | 2 steps, done / current / next | Onboarding | ➕ new (drawn in 01) |
| 37 | **Selectable card** | radio card with icon, text, chips | Onboarding use case | ➕ new (drawn in 01) |
| 38 | **ID card** | screen and print (85.6 × 54 mm) | | ➕ new (drawn in 14) |
| 39 | **Icon** | line, 20 px (16 inside badges); 1.5 px stroke | Use the Figma set; no emoji or text symbols | ✅ |

## Wording rules
- Sentence case everywhere except table headers (Figma). Buttons say the verb + the object ("Save changes", "Mark all present").
- Don't join meta with "·" in running text; use separate lines or columns. A short, fixed label such as "Kiosk · Main Gate" is the only exception, and it is split into 2 lines on phones.
- Times are `08:42 AM`; dates are `21 Nov 2026`; percentages are whole numbers.
- Error messages say what happened and what to do next.

## For the Figma file (later, when the owner asks)
Add the ➕ components to the kit, with the variants above, before redrawing the screens. Then rebuild screens 03, 12, 13, 04, 15, 05 and the member screens from these components.

Related: [[02 Screens]], [[Design Audit]], [[Figma Gap List]]


## Components added for the scan flow (2026-11-29, branch `feature/frontend-rework`)
Code in `apps/web/src/components/`. Shared pieces are used by two or more screens.
| Component | Where | What it does |
|---|---|---|
| DataTable | `DataTable.tsx` | One table for every list: sortable headers (`aria-sort`), selectable rows, sticky header, skeleton rows, card list on phones |
| FilterBar, SearchBox, FilterSelect, DateRangePicker | `FilterBar.tsx` | Shared filter row; search waits 300 ms; date presets Today / This week / This month / Last month |
| Pagination, BulkBar | `Pagination.tsx`, `BulkBar.tsx` | "Showing 1–25 of N", page size 25/50/100; the "N selected" action bar (sticks to the bottom on phones) |
| Drawer, useFocusTrap | `Drawer.tsx`, `useFocusTrap.ts` | Moved from `members/`; used by every side panel |
| Form set | `form.tsx` | TextField, SelectField, NumberField (minutes), TimeField, Toggle, ChipSelect, Segmented |
| EntityPicker | `EntityPicker.tsx` | Search-as-you-type picker for students, teachers, classes (keyboard: arrows, Enter, Esc) |
| TimingEditor, TimingPanel | `timing/` | Each field is **Inherit** (value + source chip) or **Override**; saves only overrides |
| EffectiveTimingSummary, SourceChip, TimingTimeline | `timing/` | One line + source chips; the bar opens → present → late → ends → closes, with exact times under it |
| QrDisplay, printCards | `qr/` | The QR box and the A4 sheet of ID cards (8 per page) |
| ScannerPanel, ScanResultCard, WedgeInput, RecentScans, StartSessionDialog | `scanner/` | Camera + USB scanner, green / orange / blue / red result card with sound, recent 20 scans, "start for today only" timing |
| RecordDrawer, CorrectionModal | `attendance/` | Record history and correction with a required reason |
| StatusBadge (extended) | `StatusBadge.tsx` | Also Scheduled, Live, Ended, Cancelled |
| DemoDataChip | `DemoDataChip.tsx` | "Demo data" chip while mocks are on, with "Reset demo data" |
