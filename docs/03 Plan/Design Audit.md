# Design Audit (Hallmark) — 2026-11-22

Read-only audit of the Figma file. Nothing in Figma was changed.
Checked: Components, 01 Onboarding, 02 Login, 03 Dashboard, 05 Kiosk, 07 Mobile home, 13 Members.

## The read
- **What it's for:** staff and students mark attendance fast (QR or ID), and admins see who is in.
- **What works (keep):** the layouts are clear, the tables are readable, the kiosk split (camera + numpad) is right, the mobile "Today" card is a strong moment.
- **Why it looks basic:** it uses the stock Tailwind palette (slate + blue-600) with no depth. Every surface is the same white card with a grey border, and every screen has the same weight, so nothing stands out.
- **What's broken:** text contrast fails in 3 places, the leave status uses the primary blue, and the font styles use 100% line height.

## Floor findings (must fix)
- [ ] **Tracked-caps labels** (gate 9): `ORGANIZATION`, table heads (`MEMBER`, `DEPARTMENT`…), `STEP 1 OF 3`, `THIS MONTH`, badges `PRESENT/ABSENT/LATE/LEAVE`. Change them to sentence case in the body font, one size smaller, with no letter spacing.
- [ ] **Eyebrow** (gate 9): remove `STEP 1 OF 3` on 01. The stepper above already says it.
- [ ] **Dot-joined meta strings** (gate 10): "College · 2,340 members", "Saturday, 21 Nov · Good morning", "Kiosk · Main Gate", "Refreshes every 30 sec · Brightness up…", footer "© 2026 MarkIt · Privacy · Terms". Split them into separate lines or separate elements.
- [ ] **Arrows glued to text** (gate 10): "View all →", "Continue →". Drop the arrow, or make it a separate icon with its own spacing.
- [ ] **Decorative status dot** (gate 10): the green dot in "Camera active" on 05. Use a real camera icon.
- [ ] **No focus state** (gate 6): buttons, tabs, nav items and toggles have no focus-visible variant. Inputs have one, so copy that ring.

## Reflex findings (should fix)
- [ ] **Four identical stat cards** (03): an icon in a tinted square, a number, and a delta, repeated four times. Make **Attendance rate** lead (large, on the brand surface) and make the other three a quiet row.
- [ ] **Login brand panel** (02): a flat blue slab with a three-item checklist. Replace it with the brand gradient and one real thing, such as a live check-in toast or the QR card.
- [ ] **Everything is a bordered white card**: try borderless sections on the `bg` colour with spacing, and keep borders for tables and inputs.
- [ ] **Kiosk success** (05): a small toast at the bottom. At a gate, people read from 2 m away, so make it a full-panel success flash, 2–3 s, then auto-reset.
- [ ] **Inter as the display face**: allowed (it's the brand), but use the Inter Display optical size or a tighter letter spacing (−2%) for headings so they don't look default.

## Colour and contrast bugs
| Where | Now | Ratio | Fix |
|---|---|---|---|
| Green text ("+3.2%", "16 Present") | #16A34A on white | 3.30 ❌ | text #15803D (5.02) |
| Orange text ("+12 vs yesterday", Late) | #D97706 on white | 3.19 ❌ | text #B45309 (5.02) |
| Placeholder / subtle text | #94A3B8 on white | 2.56 ❌ | #8A94AD only for placeholders, never for info |
| Leave badge | primary blue | — | its own colour (teal), so it isn't confused with buttons |
| Red/green attendance bars (13) | colour only | — | keep the % number next to it (already there) ✓ |

## Conflicts with docs
- [ ] **Login role tabs (Admin/Teacher/Student)**: the role comes from the server, so the client should never pick it (CLAUDE.md). The owner kept the tabs in the design, so in code they must not send the role: the server decides it.
- [ ] **"Sign in to Govt. College, Lahore"**: the org isn't known before login. Check the API doc, or show it only after an org slug/subdomain is set.

_Login (02, 06) redesign tried 2026-11-22 and reverted at the owner's request. Login stays as originally designed._

## Missing states (desktop)
- [ ] Empty: Members (no members yet), Dashboard (day 1, no check-ins), Reports.
- [ ] Loading: a table skeleton and a stat skeleton.
- [ ] Error: a failed load with a retry, and kiosk camera permission denied.
- [ ] Screen 21 is missing from the file.

## Token gaps (Components page) — done 2026-11-22
- [x] Light colour values updated in place in `MarkIt / Color` (same variable IDs, so the screens updated automatically). Added `brand-950/800/200`, `leave`, `leave-subtle`, and WEB code syntax `var(--color-…)` on every colour.
- [x] Text styles now use explicit line heights (body 150%, small 145%, caption 140%, headings 125–130%, display 120%), and Display/H1/H2 have tighter letter spacing.
- [x] New `MarkIt / Dimension` collection with `radius/sm,md,lg,full` (6/10/16/999) and `space/1…16` on a 4-pt scale.
- [x] Paint style `Brand/Gradient` added (blue → navy plus a soft highlight). It isn't applied to any screen yet.
- [ ] Shadows (effect styles) are still not defined.
- [x] Components fixed 2026-11-22: Status Badge now reads "Present/Absent/Late/Leave" in sentence case with no letter spacing, uses the semantic variables, and Leave is teal. The Sidebar label is now "Organization". The focus ring is solid (2px white gap + 2px primary) on the Button focus variants, and the Toggle has new `Focus=True` variants. The last hard-coded strokes are bound. The instances on screens updated automatically.
- [ ] Hard-coded colours and capitals are still on the **screens** (not components): table heads, "+12 vs yesterday" orange, "THIS MONTH", "STEP 1 OF 3". Fix these in the screens step.
- [ ] Dark-mode values are still the old ones. Only the new tokens have dark values.

---

## Final palette (proposal)

Keep **#2563EB** as the brand colour. Tint the neutrals slightly blue (not stock slate) so the whole UI feels like one family. Add one deep navy for depth.

| Token | Hex | Use |
|---|---|---|
| `brand-950` | #0B1B4D | deep navy: gradient end, kiosk/brand surfaces |
| `brand-800` | #1E3A8A | gradient middle |
| `brand-700` | #1D4ED8 | pressed / hover |
| `brand-600` | **#2563EB** | primary |
| `brand-200` | #BFDBFE | chart bars, soft fills |
| `brand-50` | #EFF6FF | selected / subtle |
| `bg` | #F6F8FC | app background |
| `surface` | #FFFFFF | cards, tables |
| `surface-muted` | #EEF2F9 | chips, numpad keys |
| `border` | #E3E8F2 | default border |
| `border-strong` | #C9D2E3 | inputs |
| `text` | #0B1530 | main text (navy ink, not black) |
| `text-muted` | #5A6785 | secondary (5.3:1 on bg) |
| `text-subtle` | #8A94AD | placeholders only |
| `success` / `-subtle` | #15803D / #E8F7EE | present |
| `warning` / `-subtle` | #B45309 / #FEF3E2 | late |
| `danger` / `-subtle` | #B91C1C / #FDECEC | absent, errors |
| `leave` / `-subtle` | #0E7C7B / #E6F4F3 | approved leave |

### Gradient: one, single-hue, used in 3 places only
`brand-gradient: linear-gradient(135deg, #2563EB 0%, #1E3A8A 65%, #0B1B4D 100%)`
plus a soft highlight: `radial-gradient(60% 50% at 20% 0%, rgba(255,255,255,.18), transparent)`.

It goes from blue to navy and never to purple (purple-to-blue is a banned Hallmark tell). Use it on:
1. the Login brand panel (02, 06)
2. the mobile "Today / Scan to check in" card (07)
3. the dashboard's Attendance rate lead card and the kiosk success flash (05)

Everywhere else stays flat. The gradient only feels special because it is rare.

---

## Plan (in order)
1. **You:** approve or change the palette and the gradient above.
2. **Figma tokens** (with your OK): add the missing colour variables, fix the line heights, and add radius (6/10/16), spacing (4-pt scale) and a gradient style.
3. **Components:** sentence-case badges and table heads, focus rings on every control, the leave colour.
4. **Screens:** Login → Onboarding → Members first. Apply the Floor fixes, the gradient spots, and remove the role tabs.
5. **Dashboard + Kiosk:** the lead stat card, and the full-panel success flash.
6. **Missing states:** empty, loading and error for Members and Dashboard. Add screen 21.
7. **Lock in code:** put the same tokens into the Tailwind config (`theme.extend.colors`) when the repo is set up.
