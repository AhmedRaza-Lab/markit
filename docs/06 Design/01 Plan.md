# 3. Plan — sitemap, flows, screens, edge cases

Part of [[00 Design Spec]]. **Updated 2026-11-29** for the scan flow ([[Revised Flow Plan]] §3 and §7).

## Sitemap per role

```mermaid
flowchart TD
  L[Login] --> R{role}
  R -->|ADMIN, not onboarded| O1[Onboarding 1 · Use case] --> O2[Onboarding 2 · Organization] --> AD
  R -->|ADMIN| AD[Dashboard]
  R -->|MANAGER| TD[Dashboard · my classes]
  R -->|MEMBER| MH[Home · Today result + My QR button]

  AD --- A1[Check-in · Today / Live session: Scanner + Roster]
  AD --- A2[Members] --- A2a[Add / edit drawer] & A2b[Bulk upload] & A2c[QR card] & A2d[Reissue card]
  AD --- A3[Attendance · Past sessions] --- A3a[Session detail]
  AD --- A4[Leave requests]
  AD --- A5[Reports · Monthly register]
  AD --- A7[Classes] --- A7a[Enrolled] & A7b[Schedule] & A7c[Timing]
  AD --- A8[Audit log]
  AD --- A6[Settings] --- A6a[Timing] & A6b[Custom timings] & A6e[Devices] & A6d[Roles · read-only]

  TD --- T1[Check-in · Today / Live session: Scanner + Roster]
  TD --- T2[Attendance · Past sessions]
  TD --- T3[Leave requests · own classes]
  TD --- T4[Reports · own classes]

  MH --- M1[My QR · show + print card]
  MH --- M2[History]
  MH --- M3[Leave · apply + my requests]
  MH --- M4[Profile]

  K[Kiosk /kiosk] --> K1[Enter device key once] --> K2[Scanner idle] --> K3[Result + Undo / error]
  K2 -.fallback.-> K4[Numpad ID]
```

### Navigation
| Role | Desktop sidebar (≥ 1024 px) | Phone (< 768 px) |
|---|---|---|
| Admin | Dashboard · Check-in · Members · **Classes** · Attendance · Leave requests (badge) · Reports · **Audit log** · Settings | Same items in a slide-in drawer (hamburger) |
| Teacher | Dashboard · **Today / Live session** · Attendance · Leave requests (badge) · Reports | Drawer |
| Member | Dashboard · **My QR** · Attendance · Leave | **Bottom tab bar**: Home · **My QR** · History · Profile ([[ADR-013 Member bottom tab bar]]). Leave is reached from Home and Profile |

Between 768 and 1023 px the sidebar collapses to 72 px icons with tooltips.

## Main user flows

### F1 Teacher takes attendance (scanner + roster)
```mermaid
flowchart LR
  a[Today → class from the schedule] --> b[Start]
  b --> c{Tab}
  c -->|Scanner| d[Scan each student's QR; result card + sound; list fills live]
  c -->|Roster| e[Mark all present]
  e --> f[Tap the exceptions: Absent / Late / Leave]
  d --> f
  f --> s[Save attendance → confirm with counts]
  s --> g[End session]
  g --> h[Confirm: N not marked will be Absent]
  h --> i[Summary toast + session in Past sessions]
```
- Both modes are tabs of one session. The teacher can switch at any time: Scanner first, then Roster for students without a card or phone.
- **Mark all present** only fills people with **no** row yet. It never overwrites a scan or an approved leave ([[ADR-011 Roster mark all present]]).
- A scan of someone not in the class shows red "Not in this class" with **Mark anyway** (manual, audit-logged).

### F2 Member shows their QR
Home → **My QR** (or the tab) → full-screen QR → staff scan it → Home shows "Present · 09:02 · BSCS 5th – A" (live or on reload). **Print card** / **Download PNG** from the same screen. The member never scans anything.

### F3 Kiosk
Open `/kiosk` → type the **device key** once (stored on the device) → idle "Show your QR to the scanner" (camera or USB scanner; numpad as fallback) → scan → full-panel green "Ali Raza · Present · 08:42" for 3 s with **Undo** (10 s) → back to idle. Errors (unknown card, card replaced, no class now, already marked, too early) show a red or blue panel for 3 s.

### F9 Admin sets up scanning
Departments → Classes → Enrollments → Schedule → Timing → Devices → print cards. Details in [[User Flows]] §1c.

### F10 Lost card
Members → row ⋯ → **Reissue QR card** → confirm → new card made, old one revoked, audit row written.

### F4 Admin first run
Seed admin logs in → Onboarding 1 (type) → 2 (name, departments, classes, working days, day start, late after) → Dashboard (empty state: "Add your members" and "Start a session").

### F5 Members
Members → Add member (drawer) or Bulk upload (choose .xlsx → preview with error rows → import valid rows) → row ⋯ → Edit / Reset password / QR card / Deactivate. Bulk: select rows → Print QR cards · Move to class · Deactivate.

### F6 Leave
Member: Leave → Apply (type, from, to, reason) → Pending. The teacher or admin sees the sidebar badge → Leave requests → Approve or Reject (with an optional note) → the member sees the status; ABSENT days in the range turn into LEAVE.

### F7 Reports
Reports → class + month → register grid → Export Excel. A teacher sees only their own classes.

### F8 Fix a mistake
Attendance → Past sessions → filters → open the session → change a status → saved with a toast. Only Admin, or a Manager of that class, can do this.

## Screen list
S-numbers are used in [[02 Screens]]. F = Figma frame.

| S | Screen | Figma | Roles | Route |
|---|---|---|---|---|
| S1 | Login | Auth page, 06 | public | `/login` |
| S2 | Onboarding · Use case | 01 | Admin (first run) | `/onboarding` |
| S3 | Onboarding · Organization | 10 | Admin (first run) | `/onboarding` step 2 |
| S4 | Dashboard (admin / teacher) | 03 | Admin, Manager | `/` |
| S5 | Home (member): My QR button, today's result | 07 | Member | `/` |
| S6 | Today, Live session: **Scanner** + Roster | 12 (old QR panel) + new | Admin, Manager | `/check-in`, `/check-in/:sessionId` |
| S7 | **My QR** (show + print card) | new (old 08, 18, 19, 20 removed) | Member | `/my-qr` |
| S8 | Kiosk: scanner-first, device key, Undo | 05 (old) + new | Device key | `/kiosk` |
| S9 | Members list | 13 | Admin | `/members` |
| S10 | Add / edit member drawer | 14 | Admin | drawer on `/members` |
| S11 | Bulk upload | 14 (tab "Bulk upload") | Admin | drawer on `/members` |
| S12 | QR ID card | 14 (ID card preview) | Admin; Member (own) | dialog |
| S13 | Classes and departments (page, list) | 16 (old card) | Admin | `/classes` |
| S14 | Past sessions and session detail | none in Figma (new) | Admin, Manager | `/attendance`, `/attendance/:sessionId` |
| S15 | My history | 09 | Member | `/attendance` |
| S16 | Reports · monthly register | 04 | Admin, Manager | `/reports` |
| S17 | Leave requests (review) | 15 | Admin, Manager | `/leave` |
| S18 | Apply for leave and my requests | 23 | Member (and Manager for themselves) | `/leave` |
| S19 | Settings | 16 | Admin | `/settings` |
| S20 | Profile | 27 | Member (and others, small) | `/profile` |
| S21 | System pages: 404, no access, session expired, server down | none (new) | all | — |
| S22 | Classes detail: Enrolled / Schedule / Timing | none (new) | Admin (Manager: read) | `/classes/:id` |
| S23 | Devices | none (new) | Admin | `/settings#devices` |
| S24 | Reissue card (dialog from Members) | none (new) | Admin | dialog |
| S25 | Audit log | none (new) | Admin | `/audit-log` |

Not designed (V2): 17 Office dashboard, 22 Offline, 24 Employee check-out, 25 and 26 Forgot password, Notifications, Holidays, Billing.

## Edge cases (each one is handled in a screen spec)
| Area | Case | Handling |
|---|---|---|
| Session | Teacher starts a class that is already live | 409: "BSCS 5th – A already has a live session" + **Open it** |
| Session | Teacher closes the tab while live | The session stays live; Dashboard shows "Live now" with **Resume** |
| Session | End with nobody marked | Confirm: "All 45 will be marked Absent" (red), Cancel is the default focus |
| Session | Mark all present when some already scanned | Only empty rows are filled in the draft; the save bar shows the counts |
| Session | Leaving or ending with unsaved roster changes | "You have N unsaved changes." Save / Discard / Stay ([[ADR-011 Roster mark all present]]) |
| Kiosk | Wrong person marked | Undo within 10 s on the same kiosk, audit-logged; later only a teacher or admin ([[ADR-014 Kiosk undo and audit log]]) |
| Session | Non-working day | Banner "Saturday is not a working day. Check-ins count as Present and don't affect %" |
| Session | A member with approved leave | Shown as Leave, locked (tooltip "Approved leave 21–22 Nov") |
| Scan | Duplicate scan (same person, same session) | First valid scan wins. Later ones: `ScanEvent DUPLICATE`, blue "Already marked 09:02". No status change |
| Scan | Network retry (same `clientEventId`) | Returns the first result; no second event |
| Scan | Wrong class (not enrolled) | `WRONG_CLASS`, red "Not in this class", nothing in Attendance. Teacher: **Mark anyway** (manual, audit-logged) |
| Scan | Student in several classes | No conflict: each session checks its own class; Home lists each class |
| Scan | Overlapping sessions | Teacher device: the open session. Kiosk: nearest start, logged ([[Data Model]]). Same class twice in the same slot is blocked by a unique key |
| Scan | Late arrival | Server rules: PRESENT → LATE → `afterCutoff` (default LATE) |
| Scan | Too early / after close | Rejected with a reason; ScanEvent kept |
| Scan | Approved leave | A scan still records Present/Late (they came). No scan → LEAVE at session end |
| Scan | Lost or shared card | Admin **Reissue**; old card gives red "Card replaced, see the office" (`REVOKED`) |
| Scan | Unknown QR | `UNKNOWN`, red "Not a MarkIt card" |
| Scan | Deactivated member | Red "Account inactive" |
| Scan | Camera blocked or broken | Teacher: USB scanner or Roster. Kiosk: numpad. Admin sees offline kiosks by `lastSeenAt` |
| Scan | Clock skew | Server time is the truth for online scans |
| Session | Teacher forgets to end | V1: "End" reminder on the dashboard. V2: auto-end |
| Session | Session cancelled | `CANCELLED`: no auto-absent, left out of % |
| Kiosk | Wrong or revoked device key | Key screen with an error; nothing is marked |
| Kiosk | No class right now | V1: the daily gate session ([[ADR-009 Kiosk gate session]]) |
| Manual | Correction | `source = MANUAL`, `updatedById`, note, and an AuditLog row with before → after |
| Members | Duplicate email or ID | Field error from the 409 |
| Members | Admin tries to deactivate or demote self | Action hidden for own row; the API also blocks it |
| Members | Import with 500+ rows | "Max 500 rows per file. Split the file." |
| Members | Import with some bad rows | Preview shows a count + each bad row with its Excel row number; **Import N valid rows** |
| Classes | Delete a class with sessions | Becomes **Archive** (keeps history); "Move students" for a term change |
| Reports | Month with no sessions | Empty state "No sessions in November for this class" |
| Reports | Member joined mid-month | % counts only sessions after they joined (as ADR-010) |
| Leave | To date before From date | Field error "End date must be on or after start date" |
| Leave | Overlaps a pending or approved request | Blocked: field error "You already have leave on 21 Nov" (409, *needs API change*) |
| Leave | Approving changes past attendance | Confirm text: "3 Absent days will become Leave" |
| Auth | Cookie expired mid-work | Toast "Your session ended. Log in again" → Login → back to the same page |
| Auth | Deactivated user logs in | "This account is inactive. Ask your administrator." |
| Any | Server down | Top banner "Can't reach MarkIt. Retrying…" + **Retry** |
| Any | Slow network | Skeletons after 300 ms; buttons show "Saving…" |
| Labels | Office org | "Student" becomes "Employee", "Teacher" becomes "Manager", "Class" becomes "Department/Team", everywhere |
