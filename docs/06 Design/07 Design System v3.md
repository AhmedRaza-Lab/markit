# Design System v3 (brand from the logo, 2026-12-13)

Source: the owner's logo pack (`apps/web/public/brand/`). Decision: [[ADR-021 Brand from the logo]]. It replaces the
colours and fonts of [[06 Design System v2]]; layout, spacing and component behaviour from v2 still hold.
All values live in `apps/web/src/index.css` (`@theme`), so a page never needs its own colour.

## 1. Colour
| Token | Value | Use |
|---|---|---|
| `primary` | `#3A2FA0` | Logo indigo. Primary buttons, selected chips, links' base, chart line |
| `primary-dark` | `#2E2484` | Hover, links |
| `primary-deep` | `#2B2280` | Text on soft indigo |
| `primary-light` / `primary-subtle` | `#E4E2F8` / `#F1F0FC` | Avatars, chip hover / selected card, ghost hover |
| `outline` / `chip-line` | `#C8C3EE` / `#D6D2F2` | Outline button border / chip border |
| `focus` | `#8B82DE` | 3 px focus ring, chart target line |
| `brand-green` | `#23C55E` | Logo check. Decoration on dark brand panels only |
| `ink` / `muted` / `faint` | `#15123A` / `#55527A` / `#8986A6` | Text |
| `line` / `line-strong` | `#E3E1F3` / `#D2CFEA` | Borders / input borders |
| `canvas` / `surface-soft` / `surface-muted` | `#F4F3FB` / `#F8F7FD` / `#EFEEF9` | Page / inner panels / quiet fills |
| `accent-*` | `#5B50C8`, line `#CDC8F1`, soft `#E4E2F8`, tint `#F6F5FE` | Structure only: table tray, selected item, Active people |

Gradients: nav `#1C1660 → #3A2FA0`; hero `#2E2484 → #3A2FA0 → #5B50C8`; sign-in panel uses the nav gradient.

### Status (one set everywhere)
| Status | Main (dots, bars) | Soft fill | Ink (text on soft) | On the brand hero | Strong (white text on it) |
|---|---|---|---|---|---|
| Present | `#16A34A` | `#DCFCE7` | `#166534` | `#86EFAC` | `#15803D` |
| Late | `#B45309` | `#FEF0D4` | `#8A3F06` | `#FCD34D` | main |
| Absent | `#B91C1C` | `#FDE4E4` | `#971616` | `#FCA5A5` | main |
| On leave | `#0E7490` | `#D8F3F9` | `#0B5C73` | `#67E8F9` | main |
| Not yet | `#475569` | `#E6EAF1` | `#334155` | white 35% | main |
| Approved (not attendance) | `#15803D` | `#E8F7EE` | `#14532D` | | |

## 2. Type
Body: **Inter** (variable). Display: **Lexend** (variable, self-hosted in `src/assets/fonts/`, OFL licence beside it).
`h1` and `h2` get Lexend automatically; big numbers add `font-display`.

| Class | Size | Use |
|---|---|---|
| `text-2xs` | 11 | Badge labels, axis ticks |
| `text-xs` | 12 | Captions, meta |
| `text-label` | 13 | Field labels, chips, table extras |
| `text-sm` | 14 | Body, buttons, table cells |
| `text-md` | 15 | Lead lines |
| `text-lg` / `text-xl` | 18 / 20 | Card titles |
| `text-title` | 32 (24 on phones) | Page title, Lexend 600 |
| `text-4xl`…`text-7xl` | 36–72 | KPI and hero numbers, Lexend 600 |

## 3. Radius, shadow, spacing
- Radius: `rounded-control` 10 (buttons, nav items), `rounded-panel` 12 (inner panels, inputs' groups), `rounded-card` 16,
  `rounded-hero` 20; badges, chips and pills are `rounded-full`.
- Shadows: `shadow-card`, `shadow-lift` (KPI hover), `shadow-cta`, `shadow-hero`, `shadow-overlay` (drawers, modals, toasts, bars).
- Spacing: 4 px base, page sections 24, cards 16 apart, card padding 24 (16 on phones). Unchanged from v2.

## 4. Components (what changed in v3)
| Component | File | v3 |
|---|---|---|
| Badge | `ds/Flag.tsx` | Owner's style: tinted pill + light border, filled circle with a white icon, UPPERCASE 11/600 label. Tones: present, warning, danger, leave, notyet, success, accent, live (solid indigo with a pulsing dot) |
| Status badge | `StatusBadge.tsx` | Every status through Flag, each with its own icon (check, clock, x, send, minus, calendar) |
| Rate badge | `ds/RateBadge.tsx` | Number pill with light border; red under the target, green at or above. Used in every table's rate column |
| Button | `Button.tsx` | Danger and success hover use their ink tokens |
| Table | `DataTable.tsx` | Rows that open something are keyboard reachable (Tab, Enter or Space); checkboxes read the person's name |
| Loading | `States.tsx` `PageSkeleton` | Whole-page skeleton in the page's shape (title, number cards, tabs, panel) |
| Fields | `form.tsx` | One `TextField` for reasons in dialogs (cancel, correction, mark anyway) instead of inline inputs |
| ID card | `members/IdCard.tsx` | Indigo card, green check tile, green stripe; PNG and print use `lib/brand.ts` |

## 5. Rules
- No hex colours, no Tailwind palette colours (`blue-500` …) and no rounded-[px] in pages; use the tokens above.
- Colour is never the only signal: badges always carry a word and an icon.
- Focus: 3 px `focus` ring, 2 px offset, on everything that can be clicked.
