# Figma Inventory

Everything in the Figma file, read through the Figma connector on 2026-11-28. File: `on0vNAQh8bBKWpo5ooTY5O` ([link](https://www.figma.com/design/on0vNAQh8bBKWpo5ooTY5O)). Screenshots are in `docs/05 Notes/figma-refs/`.

## Pages
| Page id | Name | What is on it |
|---|---|---|
| `0:1` | MarkIt | Component kit and all product screens (27 frames) |
| `43:1637` | Auth | Login: default `43:1638`, error `43:1764`, loading `43:1823`. **This page is the source of truth for Login.** |

## Frames on page `MarkIt`
| # | Node id | Name | Size | Scope | Screenshot |
|---|---|---|---|---|---|
| 00 | `1:2` | 🧩 Components | 1466×2199 | Kit | `00-components.png` |
| 01 | `2:21` | Onboarding – Choose use case | 1440×900 | V1 | `01-usecase.png` |
| 02 | `2:133` | Login (Admin / Teacher / Member) | 1440×900 | Old. Replaced by the Auth page | `02-login-roles.png` |
| 03 | `3:53` | Admin Dashboard | 1440×1088 | V1 | `dashboard.png` |
| 04 | `3:477` | Attendance Reports | 1440×1009 | V1 | `reports.png` |
| 05 | `3:395` | Check-in Kiosk (QR + ID entry) | 1440×900 | V1 (ID entry only) | `kiosk.png` |
| 06 | `3:1353` | Mobile – Login | 390×844 | V1 | `06-mobile-login.png` |
| 07 | `3:1394` | Mobile – Home & My QR | 390×844 | V1 | `home.png` |
| 08 | `3:1698` | Mobile – Scan QR check-in | 390×844 | V1 | `scan.png` |
| 09 | `3:1935` | Mobile – Attendance history | 390×844 | V1 | `history.png` |
| 10 | `8:571` | Onboarding – Organization details | 1440×900 | V1 | `10-org-details.png` |
| 11 | — | (deleted: Invite team) | — | Not doing ([[ADR-005 No public signup]]) | — |
| 12 | `8:850` | Teacher – Live session QR | 1440×900 | V1 | `live.png` |
| 13 | `9:750` | Members | 1440×900 | V1 | `13-members.png` |
| 14 | `9:1168` | Members – Add member drawer | 1440×900 | V1 | `14-add-member.png` |
| 15 | `9:1770` | Leave requests | 1440×1026 | V1 | `leave.png` |
| 16 | `9:2178` | Settings | 1440×1422 | V1 (Attendance rules only); the rest is V2 | `16-settings.png` |
| 17 | `9:2584` | Office Dashboard (check-in / check-out) | 1440×900 | V2 | `17-office-dashboard-v2.png` |
| 18 | `9:3016` | Mobile – Check-in success | 390×844 | V1 | `ok.png` |
| 19 | `9:3059` | Mobile – QR expired / invalid | 390×844 | V1 | `expired.png` |
| 20 | `9:3095` | Mobile – Already marked | 390×844 | V1 | `already.png` |
| 21 | — | (missing in file) | — | — | — |
| 22 | `9:3166` | Mobile – Offline | 390×844 | V2 | `22-offline-v2.png` |
| 23 | `9:3192` | Mobile – Apply for leave | 390×844 | V1 | `applyleave.png` |
| 24 | `9:3248` | Mobile – Employee home (check-out) | 390×844 | V2 | `24-employee-checkout-v2.png` |
| 25 | `14:1565` | Forgot password – Enter code | 1440×900 | V2 | `25-forgot-password-v2.png` |
| 26 | `14:1659` | Mobile – Forgot password | 390×844 | V2 | `26-mobile-forgot-v2.png` |
| 27 | `14:1706` | Mobile – Profile | 390×844 | V1 (view only) | `27-mobile-profile.png` |
| — | `3:1380` | Spacer | 100×100 | Helper, not a screen | — |

## Variables (tokens) — from `get_variable_defs` on the component kit
| Token | Value | Token | Value |
|---|---|---|---|
| `color-primary` | #2563EB | `color-text` | #0B1530 |
| `color-primary-strong` | #1D4ED8 | `color-text-muted` | #5A6785 |
| `color-primary-subtle` | #EFF6FF | `color-text-subtle` | #8A94AD (placeholders only) |
| `color-on-primary` | #FFFFFF | `color-border` | #E3E8F2 |
| `color-bg` | #F6F8FC | `color-border-strong` | #C9D2E3 |
| `color-surface` | #FFFFFF | `color-surface-muted` | #EEF2F9 |
| `color-success` / `-subtle` | #15803D / #E8F7EE | `color-warning` / `-subtle` | #B45309 / #FEF3E2 |
| `color-danger` / `-subtle` | #B91C1C / #FDECEC | `color-leave` / `-subtle` | #0E7C7B / #E6F4F3 |

The Design Audit also added brand-950 #0B1B4D, brand-800 #1E3A8A, brand-200 #BFDBFE, radius 6/10/16/999, a 4-pt spacing scale and `Brand/Gradient` ([[Design Audit]]).

### Text styles (all Inter)
| Style | Size / weight / line height |
|---|---|
| Title | 16 / 600 / 130% |
| Body/Regular · Medium · Strong | 14 / 400 · 500 · 600 / 150% |
| Small/Medium · Strong | 13 / 500 · 600 / 145% |
| Caption/Regular · Medium | 12 / 400 · 500 / 140% |
| Overline | 12 / 600 / 140% |
Screens also use bigger page titles (28–32 / 700) and display numbers (32 / 700) that are not saved as styles yet.

## Components (frame `1:2`)
- **Icons**: about 45 line icons at 20 px (home, users, qr, calendar, chart, settings, logout, school, building, check, search, clock, bell, id-card, download, arrow, user, plane, login, user-plus, upload, printer, wifi-off, map-pin (unused, [[ADR-001 No location check]]), alert, refresh, x, more, mail, chat, phone, play, stop, copy, filter, chevron, plus, timer, scan-frame, check-circle, calendar-x, shield, moon).
- **Button**: Primary and Secondary × Default / Hover / Focus / Disabled / Loading ("Saving…").
- **Input**: Default (placeholder) / Focus / Error (with message, e.g. "Roll number not found. Check the format, e.g. BSCS-21-045") / Disabled.
- **Status Badge**: Present (green), Absent (red), Late (orange), Leave (teal). Each has an icon, a 1 px border and a tinted fill.
- **Stat Card**: icon in a tinted square, label, big number, delta line ("+0% vs yesterday").
- **Sidebar**: logo, org card (Organization / name / "College · 2,340 members"), 7 items, red count badge on Leave requests, user card (avatar initials, name, role, logout).
- **Mobile Tab Bar**: Home / Check-in / History / Profile.
- **Toggle**: on / off / focus variants.

## Comments
The file has **no comments** (checked with `get_comments`).

## Not in the kit (screens draw these by hand)
Avatar, table, pagination, tabs, filter chips, select, segmented control, drawer, modal, toast, empty state, skeleton, calendar grid, bar chart, numpad, QR box. These are specified in [[03 Components]].

Related: [[00 Design Spec]], [[Figma Gap List]], [[Design Audit]]
