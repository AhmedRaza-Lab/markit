# 3. Plan — sitemap, flows, screens, edge cases

Part of [[00 Design Spec]].

## Sitemap per role

```mermaid
flowchart TD
  L[Login] --> R{role}
  R -->|ADMIN, not onboarded| O1[Onboarding 1 · Use case] --> O2[Onboarding 2 · Organization] --> AD
  R -->|ADMIN| AD[Dashboard]
  R -->|MANAGER| TD[Dashboard · my classes]
  R -->|MEMBER| MH[Home · Today + my QR]

  AD --- A1[Check-in · Live session / Roster]
  AD --- A2[Members] --- A2a[Add / edit drawer] & A2b[Bulk upload] & A2c[QR card]
  AD --- A3[Attendance · Past sessions] --- A3a[Session detail]
  AD --- A4[Leave requests]
  AD --- A5[Reports · Monthly register]
  AD --- A6[Settings] --- A6a[Attendance rules] & A6b[Custom timings] & A6c[Classes] & A6d[Roles · read-only]

  TD --- T1[Check-in · Live session / Roster]
  TD --- T2[Attendance · Past sessions]
  TD --- T3[Leave requests · own classes]
  TD --- T4[Reports · own classes]

  MH --- M1[Check-in · Scan / code] --> M1r[Success / Expired / Already / Wrong class]
  MH --- M2[History]
  MH --- M3[Leave · apply + my requests]
  MH --- M4[Profile]

  K[Kiosk /kiosk] --> K1[Enter key once] --> K2[ID entry] --> K3[Marked / error]
```

### Navigation
| Role | Desktop sidebar (≥ 1024 px) | Phone (< 768 px) |
|---|---|---|
| Admin | Dashboard · Check-in · Members · Attendance · Leave requests (badge) · Reports · Settings | Same items in a slide-in drawer (hamburger) |
| Teacher | Dashboard · **Live session** · Attendance · Leave requests (badge) · Reports | Drawer |
| Member | Dashboard · Check-in · Attendance · Leave | **Bottom tab bar**: Home (QR) · Scan · History · Profile ([[ADR-013 Member bottom tab bar]]). Leave is reached from Home and Profile |

Between 768 and 1023 px the sidebar collapses to 72 px icons with tooltips.

## Main user flows

### F1 Teacher takes attendance, fast path (roster)
```mermaid
flowchart LR
  a[Live session → pick class] --> b[Start session]
  b --> c{Mode}
  c -->|QR| d[Show QR on projector; students scan; list fills live]
  c -->|Roster| e[Mark all present]
  e --> f[Tap the exceptions: Absent / Late / Leave]
  d --> f
  f --> s[Save attendance → confirm with counts]
  s --> g[End session]
  g --> h[Confirm: N not marked will be Absent]
  h --> i[Summary toast + session in Past sessions]
```
- Both modes are tabs of one session. The teacher can switch at any time: QR first, then roster for the phone-less students.
- **Mark all present** only fills people with **no** row yet. It never overwrites a scan or an approved leave.

### F2 Member checks in
Home → **Scan to check in** → camera → QR read → `POST /checkins/scan` → Success. A failure gives **Expired** (rescan), **Already marked**, **Wrong class** or **No camera** (enter the class code). The class code path is Check-in → bottom sheet "Enter class code" → `POST /checkins/code`.

### F3 Kiosk
Open `/kiosk` → type the key once (stored on the device) → idle "Enter ID" → type or scan the ID → Enter → full-panel green "Ali Raza · Present · 08:42" for 3 s with **Undo** (10 s) → back to idle. Errors (unknown ID, no class today, already marked) show a red or blue panel for 3 s.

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
| S5 | Home (member) | 07 | Member | `/` |
| S6 | Live session and roster | 12 (+ new roster tab) | Admin, Manager | `/check-in`, `/check-in/:sessionId` |
| S7 | Scan check-in and results | 08, 18, 19, 20 | Member | `/check-in` |
| S8 | Kiosk | 05 | Kiosk key | `/kiosk` |
| S9 | Members list | 13 | Admin | `/members` |
| S10 | Add / edit member drawer | 14 | Admin | drawer on `/members` |
| S11 | Bulk upload | 14 (tab "Bulk upload") | Admin | drawer on `/members` |
| S12 | QR ID card | 14 (ID card preview) | Admin; Member (own) | dialog |
| S13 | Classes and departments | 16 (new card) | Admin | `/settings#classes` |
| S14 | Past sessions and session detail | none in Figma (new) | Admin, Manager | `/attendance`, `/attendance/:sessionId` |
| S15 | My history | 09 | Member | `/attendance` |
| S16 | Reports · monthly register | 04 | Admin, Manager | `/reports` |
| S17 | Leave requests (review) | 15 | Admin, Manager | `/leave` |
| S18 | Apply for leave and my requests | 23 | Member (and Manager for themselves) | `/leave` |
| S19 | Settings | 16 | Admin | `/settings` |
| S20 | Profile | 27 | Member (and others, small) | `/profile` |
| S21 | System pages: 404, no access, session expired, server down | none (new) | all | — |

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
| QR | Screenshot sent to a friend | Token expires in 30 s, plus the previous window; after that, "QR expired" |
| QR | Slow phone, the code changes mid-scan | Previous window accepted |
| Check-in | Member is not in the class | 403: "You're not in BSCS 5th – A" with **Ask your teacher** |
| Check-in | Already marked | 409: "Already marked Present at 09:02" |
| Check-in | Camera denied or no HTTPS | "Camera blocked" + steps + **Enter class code** ([[ADR-008 HTTPS for phone camera]]) |
| Check-in | No live session | Member Home: "No class is live right now" |
| Kiosk | Unknown ID / deactivated member | Red panel "ID not found" / "Account inactive — see admin" |
| Kiosk | Wrong or missing key | Key screen with an error; nothing is marked |
| Kiosk | Same ID twice in 1 minute | Blue "Already marked at 08:42" |
| Members | Duplicate email or ID | Field error from the 409 |
| Members | Admin tries to deactivate or demote self | Action hidden for own row; the API also blocks it |
| Members | Import with 500+ rows | "Max 500 rows per file. Split the file." |
| Members | Import with some bad rows | Preview shows a count + each bad row with its Excel row number; **Import N valid rows** |
| Classes | Delete a class with sessions | Disabled with the reason; "Rename instead" |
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
