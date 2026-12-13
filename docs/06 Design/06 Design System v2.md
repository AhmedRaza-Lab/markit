# Design System v2 (dashboard redesign, 2026-12-06)

Source: the exported design `MarkIt Dashboard Redesign` (`Main.dc.html`, one 1440 × 1180 artboard "Dashboard", interactive).
The owner said this design is the design system for the whole product. It replaces the older Figma tokens in
[[03 Components]] where the two disagree.

**What the export contains:** one screen only: the admin Dashboard with the sidebar nav. There was **no `docs` folder**
in the export, no mobile artboard, no member screens and no separate "home page". Values below are exact from the file;
anything not in the file is marked **(assumption)**.

---

## 1. Colors

### Neutrals and brand
| Token (CSS / Tailwind) | Value | Used for |
|---|---|---|
| `ink` | `#0B1B3F` | Main text, KPI numbers |
| `muted` | `#4B5B7C` | Secondary text, captions, KPI labels |
| `canvas` | `#EEF3FF` | Page background, segmented control track |
| `line` | `#DCE6FA` | Card border, KPI border |
| `primary` | `#2563EB` | Primary buttons, today's bar, selected chip / KPI border, Present |
| `primary-dark` | `#1D4ED8` | Primary hover, links, hovered bar, readout number |
| `primary-deep` | `#1743B8` | Text on soft blue (chips, avatar initials, nav badge) |
| `primary-light` | `#DBE7FF` | Avatar background, chip hover, scanner icon tile |
| `primary-subtle` | `#EFF5FF` | Ghost hover, selected KPI fill, chart readout |
| `surface-soft` | `#F5F8FF` | Inner panels (empty states, request cards), row hover |
| `info-soft` | `#E3EDFF` | Undo bar |
| `outline` | `#BFD3FA` | Outline (ghost) button border |
| `chip-line` | `#CFDCF7` | Unselected chip border |
| `bar` | `#9DBBFA` | Chart bars (not today) |
| `focus` | `#93B4FB` | Focus ring (3 px, offset 2 px); chart target line (2 px dashed) |
| `on-dark` | `#DCE8FF` | Small text on the nav gradient |
| `on-hero` | `#E4EDFF` | Small text on the hero gradient |

### Gradients
| Name | Value |
|---|---|
| Nav | `linear-gradient(180deg, #0B2A7A 0%, #1743B8 100%)` |
| Hero | `linear-gradient(120deg, #1D4ED8 0%, #2563EB 55%, #3B82F6 100%)` |

### Attendance status (one set everywhere)
| Status | Main | Soft (fill) | Ink (text on soft) | On hero bar |
|---|---|---|---|---|
| Present | `#2563EB` | `#DBE7FF` | `#1743B8` | `#FFFFFF` |
| Late | `#B45309` | `#FEF0D4` | `#8A3F06` | `#FCD34D` |
| Absent | `#B91C1C` | `#FDE4E4` | `#971616` | `#FCA5A5` |
| On leave | `#0E7490` | `#D8F3F9` | `#0B5C73` | `#67E8F9` |
| Not yet | `#475569` | `#E6EAF1` | `#334155` | `rgba(255,255,255,.35)` |

> **Change from v1:** Present is now **blue**, not green ([[03 Components]] said green `#15803D`). Green stays only for
> non-attendance success (toasts, Approved). Leave moves from `#0E7C7B` to `#0E7490`.
> Warning text in cards (e.g. "1 not seen lately") uses Late `#B45309`.

## 2. Typography
Font: **Inter** 400 / 500 / 600 / 700 / 800 (the app ships Inter Variable locally, same family).

| Role | Size / weight / line / tracking |
|---|---|
| Hero number | 72 / 800 / 1.05 / -0.03em |
| Page title (h1) | 32 / 800 / normal / -0.02em |
| KPI number | 36 / 800 / normal / -0.02em |
| Brand word "MarkIt" | 22 / 800 / -0.02em |
| Card title (h2) | 18 / 700 |
| Hero line | 18 / 600 |
| Readout number | 20 / 700 (strong) |
| Body, buttons, nav, names | 14 / 500–600 |
| Small (chips, legend, readout text) | 13 / 600 (chips), 13 / 400 |
| Caption (meta, KPI sub, badges, axis) | 12 / 400–700 |

Numbers use tabular figures **(assumption, kept from v1)**.

## 3. Spacing and grid
- Base unit 4 px. Used steps: 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32.
- Page (main) padding **32**; gap between page sections **24**; gap between cards **16**.
- Card padding **24**; hero padding **28**; KPI padding **18 × 20**; inner panel padding **14–16**.
- Layout is **flex-wrap**, not a column grid:
  - Sidebar `flex: 1 1 248px`, min 220, max 280. Main `flex: 999 1 560px`.
  - KPI row: 5 × `flex: 1 1 170px`.
  - Chart card `flex: 3 1 520px`, roster card `flex: 2 1 380px`.
  - Bottom row: 3 × `flex: 1 1 300px`.

## 4. Radius
| Value | Where |
|---|---|
| 8 | Segmented buttons, chart bars (8 8 4 4), hero bar track |
| 10 | Nav items, logo tile, 40 px buttons |
| 12 | 44 px buttons, inner panels, org / user cards, icon tiles, badges (pill 12) |
| 16 | Cards, KPI cards |
| 18 | Chips (full pill at 36 px) |
| 20 | Hero |
| 50% | Avatars |

## 5. Shadows
| Name | Value |
|---|---|
| Card | `0 1px 2px rgba(15,42,107,.04)` |
| Card hover (KPI) | `0 8px 20px rgba(37,99,235,.14)` + `translateY(-2px)` |
| Primary button | `0 4px 12px rgba(37,99,235,.3)` (header CTA only) |
| Hero | `0 12px 28px rgba(37,99,235,.25)` |

## 6. Icons
24 × 24 viewBox, stroke `currentColor`, stroke-width **1.8** (nav, scanner), **2** (header button), 3 (logo check);
round caps and joins; drawn at 18–22 px. Paths for Dashboard, Today (QR), Classes, Students, Teachers, Attendance,
Reports, Leave (send), Settings (sliders), Sign out and the logo check are copied exactly into `components/ds/icons.tsx`.

## 7. Components (variants and states)

| Component | Variants | Default | Hover | Focus | Active / selected | Disabled | Loading | Empty | Error |
|---|---|---|---|---|---|---|---|---|---|
| **NavItem** | normal, with badge | 44 h, r10, 14/500, white text | `rgba(255,255,255,.12)` | ring `#93B4FB` | `rgba(255,255,255,.2)` + inset 3 px white bar, 600 | — | — | — | — |
| **Nav badge** | count | 20 h pill, white bg, `#1743B8` 12/700 | — | — | — | hidden at 0 | — | — | — |
| **Button primary** | md 40 / lg 44 | `#2563EB`, white 14/600, r10 / r12 | `#1D4ED8` | ring | — | 50% opacity *(assumption)* | spinner *(assumption)* | — | — |
| **Button outline** | md 40 | white, 1 px `#BFD3FA`, text `#1D4ED8` | `#EFF5FF` | ring | — | 50% *(assumption)* | spinner | — | — |
| **Text link** | — | 14/600 `#1D4ED8`, no underline | underline *(assumption)* | ring | — | — | — | — | — |
| **Card** | — | white, 1 px `#DCE6FA`, r16, card shadow, p24, h2 18/700 | — | — | — | — | skeleton *(assumption)* | text 14 muted | inline error + retry *(assumption)* |
| **KPI card** (filter) | 5 statuses | 2 px `#DCE6FA`, white, dot 10, label 14/500, number 36/800, sub 12 | lift + shadow | ring | `aria-pressed`: 2 px `#2563EB` border, `#EFF5FF` fill; click again clears | — | skeleton | 0 shown | — |
| **Chip** (filter) | label + count | 36 h pill, 1 px `#CFDCF7`, white, `#1743B8` 13/600 | `#DBE7FF` | ring | `#2563EB` fill + border, white text | — | — | — | — |
| **Segmented control** | 2 options | track `#EEF3FF` p4 r12; button 36 h r8 13/600 `#1743B8` | — | ring | `#2563EB` fill, white | — | — | — | — |
| **Status badge** | 5 statuses + others | pill r12, 4 × 10, 12/600, soft fill + ink text | — | — | — | — | — | — | — |
| **Avatar** | plain, status-tinted | 36 circle, 13/700 initials; plain `#DBE7FF`/`#1743B8` | — | — | — | — | — | — | — |
| **Roster row** | — | p10 r12, avatar + name 14/600 + meta 12 + badge | `#F5F8FF` | — | — | — | — | per-filter message | — |
| **Hero rate** | — | gradient r20 p28; 72 px rate; target line; stacked bar 16 h r8; legend | — | — | — | — | skeleton | "—" when nothing counted *(assumption)* | — |
| **Trend chart** | 7 / 30 days | bars `#9DBBFA`, today `#2563EB`, r 8 8 4 4, 184 h; dashed target 75% line | column hover → bar `#1D4ED8`, readout updates | bar is a button, focus also updates readout | — | — | skeleton | days with no class: no bar, label "No classes" *(assumption)* | inline error |
| **Undo bar** | — | `#E3EDFF` r12, 13 text, "Undo" 13/700 underlined | — | ring | — | — | — | — | toast on failure |
| **Request card** | — | `#F5F8FF` r12 p14, avatar, name, "dates · reason", Approve (primary) + Decline (outline) | — | — | — | while saving | spinner | "No requests waiting for a decision." | toast |
| **Org card / user card** | — | `rgba(255,255,255,.12)` r12 | — | — | — | — | — | — | — |

## 8. Layout patterns and responsive behavior
- **App frame:** dark gradient sidebar left, content right on `#EEF3FF`.
- **Dashboard order:** header (title + date, "Today's sessions" CTA) → hero rate → 5 KPI filters → trend chart + today's
  roster → active sessions, leave requests, scanners.
- **Responsive (from the flex-wrap rules):** cards wrap to fewer columns as width drops; at phone width every card is
  full width. The design file lets the sidebar wrap above the content on narrow screens.
  **(assumption)** On phones we keep the existing pattern instead: a top bar with a menu button that opens the sidebar
  as a drawer (staff), and the bottom tab bar for members ([[ADR-013 Member bottom tab bar]]). A sidebar stacked on top
  would push the page below the fold.
- Under 640 px **(assumption)**: main padding 16, hero number 56 px, page title 26 px.

## 9. Motion
| What | Value |
|---|---|
| KPI hover lift | `transform .15s, box-shadow .15s` |
| Chart bar height change | `height .35s ease` |
| Bar / button colour | `background .15s` |
| Reduced motion | all of the above off under `prefers-reduced-motion` **(assumption)** |

## 10. Map: existing components → v2
| Existing | v2 | Action |
|---|---|---|
| `Sidebar.tsx` (white) | Gradient sidebar, white nav, white badge | Restyled in place |
| `AppLayout.tsx` | Same frame, canvas `#EEF3FF`, mobile bar restyled | Restyled |
| `MobileTabBar.tsx` | Same, v2 colours | Tokens only |
| `StatGroup` / `StatCard` | `KpiCard` (filter button) + `HeroRate` | New in `components/ds/`; old ones kept for other pages |
| `Card.tsx` | v2 card (r16, `#DCE6FA`, shadow, h2 18/700) | Restyled in place (all pages) |
| `Button.tsx` | primary / outline + size `lg` | Restyled; `secondary` now = outline |
| `StatusBadge.tsx` | Pill, soft fill, ink text | Restyled in place (all pages) |
| `Avatar.tsx` | Plain blue or status tone | `tone` prop added |
| — | `Chip`, `Segmented`, `TrendChart`, `RosterList`, `UndoBar`, `icons` | New in `components/ds/` |
| `StaffDashboard.tsx` | v2 dashboard | Rebuilt |
| `PageHeader.tsx` | h1 32/800 | Restyled (all pages) |

## 11. Data rules that differ from the mock
- **Rate:** the mock divides by everyone expected minus leave. The app keeps [[ADR-010 Attendance percentage]]:
  (present + late) / (present + late + absent). Not-yet people are not counted until they are marked.
- **Target:** 75% (same as the mock and the v1 dashboard).
- **Kept from v1, not in the mock:** the "Needs attention" list (only shown when something needs action) and the
  teacher "My day" timeline (in place of the admin-only Scanners card).

## 12. Applied to every page (2026-12-06, second pass)
These rules were added while moving the remaining pages to v2. All follow the values above; new choices are marked **(assumption)**.

### Token changes
| Token | Was (v1) | Now | Why |
|---|---|---|---|
| `line-strong` (input borders) | `#C9D2E3` | `#CFDCF7` | Same as the chip border **(assumption: the design has no inputs)** |
| `surface-muted` (quiet fills, hover on white) | `#EEF2F9` | `#EEF3FF` | v2 canvas blue, so grey fills turn into the design's blue tints |
| Skeleton shimmer | grey | `#E3EDFF` → `#F5F8FF` | v2 blues |
| Focus ring (all components) | 2 px `primary` | 3 px `#93B4FB`, offset 2 | Same ring as the design everywhere |
| Dialog / drawer backdrop | `brand-950 / 40%` | `ink / 40%` | v2 ink |

### Components changed or added
| Component | v2 look | States |
|---|---|---|
| **StatGroup / StatCard** (changed) | Wrapping row of separate KPI cards (r16, border, card shadow, 10 px dot, 36/800 number). `lead` = small blue hero card (gradient, white text) | Not clickable; the dashboard's `KpiCard` is the clickable version |
| **Tabs `pill`** (changed) | Same as `Chip`: 36 h pill, `#CFDCF7` border, selected solid blue | Count bubble `#DBE7FF` / white 20% when selected |
| **Tabs `underline`** (changed) | Selected text `#1D4ED8`, 3 px blue underline | — |
| **DateRangePicker presets** (changed) | Same as `Segmented`: `#EEF3FF` track, selected solid blue | — |
| **DataTable** (changed) | Head `#F5F8FF`, row hover `#F5F8FF`, selected `#EFF5FF` | Loading skeleton rows; empty slot |
| **Pagination, RowMenu, Drawer close** (changed) | Hover `#EFF5FF` | Disabled 40% |
| **Modal / Drawer** (changed) | Title 20/700 | — |
| **Toast** (changed) | r12; action "Undo" 700, underlined, `#1D4ED8` | success keeps green (not attendance) |
| **RateBadge** (new, `ds/RateBadge.tsx`) | % as a pill: ≥ 75 Present colours, < 75 Absent colours, none → Not-yet colours "—" | — |
| **RateCard** (member, changed) | Blue hero (r20, gradient, 64/800 number, white bar with 75% tick); "Short" pill `#FCA5A5` / `#971616` | Empty "—" |
| **RegisterStrip / register grid** (changed) | Status cells in v2 soft fills + ink text, r8 | Days with no result: Not-yet colours |
| **Scan result card** (changed) | Present blue, Late amber, **Already marked slate** (was blue; blue now means Present), Not marked red | aria-live |
| **Kiosk result panel** (changed) | Present `#2563EB`, Already marked `#475569` | — |
| **Live roster status buttons** (changed) | Unselected: white, `#CFDCF7` border, `#1743B8` text; selected: solid status colour | Disabled when read-only |
| **Leave type picker** (changed) | Chips; selected solid blue | Focus ring |
| **Leave request card** (changed) | 2 px border; selected = `#2563EB` border + `#EFF5FF` fill (like a pressed KPI) | — |
| **Class / role tags** (changed) | Pill r12, `#DBE7FF` / `#1743B8` | — |
| **MobileTabBar** (changed) | v2 icons; active = blue text + 3 px top bar | — |
| **Logo** (login, onboarding, kiosk) | Same as the sidebar: 36 px white/blue tile, check stroke 3, 22/800 word | — |
| **Login** (rebuilt 2026-12-08) | Desktop: nav-gradient panel (46%, 480–680 px) with the headline at 72/800 (64 under 1536 px, 52 under 1280 px) inside white scan-frame corners (3 px, r8), one white scanline sweep on load (1.4 s, off for reduced motion); form on white, 420 px column, 48 px fields (`Input large`), 48 px button. Phone: short blue header with logo and framed headline (34 px), form on a white sheet (r24 top) that overlaps it by 24 px | Validation and wrong-password messages under the field; help line about password reset |

### Kept on purpose
- **Green** stays for non-attendance success only: toasts, "Approved", the Excel import "done" panel, the Annual leave chip (ADR-019).
- **Printed ID card** stays solid `#2563EB` (gradients print unevenly).
- **Reports overview** keeps ranked lists instead of bars (earlier decision: bars from 0 made 92% and 96% look the same); the numbers now use `RateBadge`.

## 13. Enhancement pass (2026-12-13, owner feedback on 7 screens)
Principle: **every page opens with what to act on; everything else stays quiet.**

### New tokens
| Token | Value | Used for |
|---|---|---|
| `teal` | `#0D9488` | Accent for structure and focus (never a status) |
| `teal-ink` | `#115E59` | Text on teal tint (table headers, day totals) |
| `teal-line` | `#99F6E4` | Highlighted borders: table trays, "Act on these", hover on rows and cards |
| `teal-soft` | `#CCFBF1` | "Active" badge, icon tiles |
| `teal-tint` | `#F0FDFA` | Table tray background, date strip on leave cards |

### New patterns
| Pattern | Look | Where |
|---|---|---|
| **Table tray** (`.table-panel`) | Teal-line frame on teal tint; each row a separate white strip (r12 ends, 6 px apart), teal edge on hover, blue when selected; headers in sentence case, teal-ink | Every DataTable list |
| **Rail** (`.rail`, `--rail` colour) | 4 px coloured left edge = "look here" (teal default, blue = live, red = under target, amber = warning) | Act on these, live / low sessions, leave dates, active settings section |
| **Status badge** | Dot + word, full pill. Live = solid blue with a pulsing white dot; Active = teal; Scheduled = white with an outline | Everywhere |
| **Live now panel** | Sidebar card (white 8% on the gradient): live classes with check-in bars, else the next class, else "No classes today" | Sidebar, admins and teachers |
| **Act on these** | White card, teal frame; one row per problem with a rail, big count, names preview and "See list" | Reports overview |
| **Session strip** | Time · class + teacher · status · stacked present/late/absent/leave bar · rate · chevron; grouped by day with the day's average | Attendance |
| **More filters** | Button with an on-count; panel (teal frame) holds rarely used filters; Done / Clear these | Attendance |
| **Date range** | Quick ranges + "Custom"; the date boxes show only for Custom | Attendance, Reports |
| **Leave card** | Compact, equal height, 3 across ≥ 1280 px (2 ≥ 768 px); dates on a teal-tint rail strip; reason cut to 2 lines with "See more"; full-width Reject / Approve | Leave review |
| **Settings menu** | Side menu (15 rem) with icon, label and one-line purpose; chips on phones; Organization leads with a blue identity banner and the live local time; save bar only when changed | Settings |
