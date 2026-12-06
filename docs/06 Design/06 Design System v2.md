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
