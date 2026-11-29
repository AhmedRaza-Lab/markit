# 7. Final checklist (self-audit)

Part of [[00 Design Spec]]. Audited 2026-11-28 against [[02 Screens]], [[Roles & Permissions]], [[MVP Scope]] and the Figma frames.

## A. Screen × state coverage
✅ = specified in [[02 Screens]] (directly, or by the shared rules at the top of that file). — = not applicable.

| Screen | Empty | Loading | Error | Success | Validation | Search/filter/sort/page | Bulk | Permissions | Mobile | A11y |
|---|---|---|---|---|---|---|---|---|---|---|
| S1 Login | — | ✅ | ✅ | ✅ | ✅ | — | — | ✅ | ✅ F06 | ✅ |
| S2 Use case | ✅ (none picked) | — | — | ✅ | ✅ | — | — | ✅ | ✅ | ✅ |
| S3 Organization | — | ✅ | ✅ | ✅ | ✅ | — | — | ✅ | ✅ | ✅ |
| S4 Dashboard | ✅ ×2 | ✅ | ✅ per block | — | — | ✅ tabs, sort, page | — | ✅ admin / teacher | ✅ | ✅ |
| S5 Member home | ✅ | ✅ | ✅ | — | — | — | — | ✅ | ✅ F07 | ✅ |
| S6 Live + roster | ✅ | ✅ | ✅ (409, QR, SSE) | ✅ summary | — | ✅ | ✅ Mark all, selected | ✅ | ✅ | ✅ |
| S7 My QR (was Scan + results; old flow, see [[Revised Flow Plan]]) | — | ✅ | ✅ 5 kinds | ✅ F18 | ✅ code | — | — | ✅ | ✅ | ✅ |
| S8 Kiosk | — | ✅ | ✅ 4 kinds | ✅ | ✅ key | — | — | ✅ key | ✅ tablet | ✅ |
| S9 Members | ✅ ×2 | ✅ | ✅ | ✅ | — | ✅ all 4 | ✅ | ✅ | ✅ cards | ✅ |
| S10 Member drawer | — | ✅ | ✅ 409 | ✅ | ✅ | — | — | ✅ (self) | ✅ full screen | ✅ |
| S11 Bulk upload | ✅ (empty file) | ✅ | ✅ | ✅ | ✅ | ✅ tabs | ✅ by nature | ✅ | ✅ | ✅ |
| S12 QR card | — | ✅ | ✅ | ✅ print / download | — | — | ✅ A4 sheet | ✅ | ✅ | ✅ |
| S13 Classes | ✅ | ✅ | ✅ | ✅ | ✅ | — | — | ✅ | ✅ | ✅ |
| S14 Past sessions | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ | ✅ |
| S15 My history | ✅ | ✅ | ✅ | — | — | ✅ month | — | ✅ own | ✅ F09 | ✅ |
| S16 Reports | ✅ ×2 | ✅ | ✅ | ✅ export | — | ✅ | — | ✅ | ✅ summary list | ✅ |
| S17 Leave review | ✅ | ✅ | ✅ | ✅ | ✅ (note) | ✅ | ✅ | ✅ | ✅ | ✅ |
| S18 Apply leave | ✅ | ✅ | ✅ | ✅ | ✅ | — | — | ✅ | ✅ F23 | ✅ |
| S19 Settings | ✅ (timings) | ✅ | ✅ | ✅ | ✅ | — | — | ✅ | ✅ | ✅ |
| S20 Profile | — | ✅ | ✅ | — | — | — | — | ✅ | ✅ F27 | ✅ |
| S21 System pages | — | — | ✅ | — | — | — | — | ✅ | ✅ | ✅ |

## B. Role × screen (matches [[Roles & Permissions]])
| Screen | Admin | Manager | Member | Kiosk |
|---|---|---|---|---|
| Dashboard | org-wide | own classes | own (Home) | — |
| Live session / roster | any class | own classes | — | — |
| ~~Check-in (member scan / code)~~: removed. Staff scan the member QR (POST /scans); member shows My QR | — | — | — | — |
| Kiosk | opens it | — | marked through it | ✅ with key |
| Members, bulk, QR | ✅ | — | own QR only | — |
| Classes, Settings | ✅ | — | — | — |
| Past sessions, fix status | any | own classes | own history only | — |
| Reports, Excel | all classes | own classes | — | — |
| Leave review | all | own classes | — | — |
| Apply leave | — | ✅ (to admin) | ✅ | — |
| Profile | small | small | full | — |

## C. Basics check
| Check | Result |
|---|---|
| Login and logout on every role, desktop and phone | ✅ S1, sidebar user card, S20 |
| First run for a new org | ✅ S2 → S3 → S4 empty state |
| Daily fast marking (bulk all present → exceptions) | ✅ S6 Roster, plus S14 for later fixes |
| Self check-in, every failure has a next step | ✅ S7 |
| Gate / office check-in without a phone | ✅ S8 |
| Add one, add many, edit, deactivate, reset password | ✅ S9–S11 |
| Classes and departments | ✅ S13 |
| History for the member | ✅ S15 |
| Monthly report + **Excel export** | ✅ S16 |
| Leave apply → review → effect on attendance | ✅ S17, S18 |
| Rules (start time, late, working days, per-person timing) | ✅ S19 |
| Profile | ✅ S20 |
| Notifications | V1 = the leave badge only (A12, owner's choice). V2 list kept |
| 404, no access, expired session, server down | ✅ S21 |
| Mobile layout for every screen | ✅ (column "Mobile" in A) |
| Labels per org type | ✅ shared rule + edge-case table |
| Tokens used everywhere; no raw hex | ✅ [[03 Components]] |
| Contrast fixes from the [[Design Audit]] (green, orange, placeholder) | ✅ tokens already fixed; spec bans `text-subtle` for information |

## D. Gaps found during the audit, and how they were fixed
| # | Gap found | Fix (where) |
|---|---|---|
| 1 | No fast bulk marking anywhere in Figma | Roster tab with Mark all present, a P / L / A / Lv row control, keyboard and Undo (S6, D1, D2) |
| 2 | No teacher dashboard or past-sessions screen in Figma | S4 teacher view, S14 |
| 3 | A teacher can apply for leave ([[Roles & Permissions]]), but there was no place for it | "My leave" tab for Managers in S17 |
| 4 | The personal QR holds `qrToken`, but the kiosk only accepts `code`, so scanning an ID card would fail | D16 in [[04 Data Model]], note in S8 |
| 5 | Bulk "Print QR cards" would need one request per member | D17 |
| 6 | Figma Login (F02) still had role tabs | Auth page wins; noted in S1 and A1 |
| 7 | The live session timer said "Ends in", but there is no end time | Changed to "Live for 12:30" (S6) |
| 8 | The Member home said the personal QR refreshes every 30 s, which is wrong (it is static) | Text replaced (S5) |
| 9 | Settings showed V2 controls | Hidden; V1 tab list (S19, A8) |
| 10 | Figma uses data we don't store (room, subject, parent phone, balances…) | List in [[04 Data Model]]; removed from the specs |
| 11 | No empty, loading or error states in Figma | Shared rules + per-screen states |
| 12 | No mobile layout for admin and teacher pages | Responsive notes on every screen |
| 13 | The notification bell had nothing to show in V1 | Removed from S4 |
| 14 | Kiosk results were a small toast at the bottom (unreadable at 2 m) | Full-panel result, 40 px name (S8) |
| 15 | Leave overlap was not checked | Blocked with a 409 (D12, edge cases) |
| 16 | The "Approve" button was blue in places | Success-green button variant (03 Components #1) |
| 17 | No undo for mistakes at the kiosk | Undo for 10 s (D3); owner to confirm (Q4) |

## E. Owner decisions (2026-11-28)
- Q1–Q4 are all decided: [[ADR-011 Roster mark all present]], [[ADR-012 Class code and class label]], [[ADR-013 Member bottom tab bar]], [[ADR-014 Kiosk undo and audit log]]. The spec has been updated to match (roster draft + save bar + confirmation + unsaved warning; code alphabet; tab bar labels; kiosk undo rules and AuditLog D18).
- After approval: add the ➕ components to the Figma kit, then redraw the screens. Building in code goes **one screen per branch**, after the owner says go (Feedback Log rule: notice and document first).


## Update 2026-11-29: scan flow rework
S5, S6, S7, S8, S13, S19 and S22–S25 follow the new flow (see [[02 Screens]]). Frontend built to mock contracts: see [[Frontend Rework Status]]. The Figma frames for the new screens are listed in [[Figma Gap List]] → "Frames to draw from code".
