# 4. Screen specs (V1)

Part of [[00 Design Spec]]. Screen numbers (S1–S21) come from [[01 Plan]]; component names from [[03 Components]]. Figma frames are named "F03" etc. ([[Figma Inventory]]).

## Rules for every screen (not repeated below)
- **Page header** (desktop): title (28/700), grey subtitle (14/400, muted) on its own line, actions on the right (secondary first, primary last). On phones, actions move under the title, or into a ⋯ menu when there are more than 2.
- **Loading:** a skeleton of the real layout appears after 300 ms (none for faster loads). Buttons show a spinner with "Saving…" and stay the same width.
- **Error:** a load failure shows an inline error card in place of the content: icon, "Couldn't load members", the reason in plain words, and **Try again**. A save failure keeps the user's input and shows a red toast, plus a field error if the API names a field.
- **Success:** a green toast (4 s, bottom right on desktop, top on phones) after every save, e.g. "Member added". There is no toast for opening or reading data.
- **Empty:** an illustration-free, **left-aligned** empty state: a 40 px icon in a tinted circle, one-line title, one-line help, and one primary action when the user can act.
- **Permissions:** the client hides what a role can't do, but **the server decides** (`requireRole`, same-org checks). A forbidden URL redirects to Dashboard with a toast "You don't have access to that page".
- **Accessibility:**
  - Every control is reachable by keyboard with a visible focus ring (2 px white gap + 2 px primary).
  - Text meets 4.5:1 contrast. Status always has text as well as colour.
  - Icons-only buttons have `aria-label`. Live regions announce toasts and live check-ins.
  - Forms put a label above every field, and errors under the field are linked with `aria-describedby`.
  - Tap targets are 44 px or more on phones.
  - Motion respects `prefers-reduced-motion`.
- **Validation:** Zod on the server for every body. The client checks the same rules on blur and on submit. Messages are full sentences that say how to fix it.
- **Tables:**
  - Header row is a light strip with grey upper-case 12/600 labels (Figma wins over the old audit). Rows are 56 px.
  - Sortable headers show an arrow, and `aria-sort` is set.
  - On phones a table becomes a card list (name + key value + badge per card).
- **Visual direction and content discipline** follow [[03 Components]] → "Visual direction" (frontend-design skill, Swiss anchor within the Figma tokens):
  - Left-aligned type; hairline-ruled grids; one blue accent; `tabular-nums` on every number.
  - No fabricated data: a value the API doesn't give yet is left empty or shown as "—". The sample names and numbers in this spec are layout samples from Figma.
- **Labels follow the org type** ([[Roles & Permissions]]). In this spec they are written as College (Student, Teacher, Class).

---

## S1 Login — Auth page + F06
- **Purpose:** sign in with an email or ID code.
- **Layout:**
  - Desktop: left brand panel (640 px, blue; pitch + 3 features), right form (400 px wide, centred).
  - Phone (F06): brand panel hidden; logo + form; footer text.
- **Content:** "Welcome back", "Sign in to your MarkIt account", **Email or ID code**, **Password** (show/hide eye button), **Sign in**, "Need an account? Ask your administrator."
- **Validation:** both fields are required ("Enter your email or ID code" / "Enter your password").
- **States:**
  - Loading: the button shows "Signing in…" and the fields are disabled.
  - Error (Figma `Login – Error`): wrong details show "Email/ID or password is incorrect" under the password field. The identifier field is not cleared.
  - Inactive account: "This account is inactive. Ask your administrator."
  - Too many tries: not in V1.
  - Success: redirect to the page the user came from, else `/`. An admin who is not onboarded goes to `/onboarding`.
- **Permissions:** public. A logged-in user who opens `/login` goes to `/`.
- **A11y:** autofocus the identifier; `autocomplete="username"` / `current-password`; Enter submits.
- **Not V1:** role tabs (F02), Forgot password (F25/26), Remember me.

## S2 Onboarding · Use case — F01
- **Purpose:** pick the org type, which sets the labels.
- **Layout:**
  - Top bar: logo, stepper (1 Use case — 2 Organization), "Need help?" (mailto the admin email from `.env`, or hidden).
  - Title "Where will you use MarkIt?" and a subtitle. The "STEP 1 OF 2" eyebrow is removed (the stepper says it).
  - 4 selectable cards (School, College / University, Office / Company, Other / General), each with an icon, a description and the role chips it gives.
  - Footer: a live summary "You picked College — labels will show Students, Teachers & Departments", **Back** (disabled on step 1), **Continue**.
- **Fields:** the org name moves to step 2 (one place only). "Approx. members" is dropped (not stored).
- **Validation:** a type must be chosen; Continue stays disabled until then.
- **States:** default = nothing selected; selected = blue border + check. Loading and error are not needed (no API until step 2).
- **Responsive:** 4 columns ≥ 1200 px, 2 columns ≥ 640 px, 1 column on phones. The footer sticks to the bottom.
- **A11y:** the cards are a `radiogroup` (arrow keys move, Space selects).

## S3 Onboarding · Organization — F10
- **Layout:** two columns: a form card, and a **Your setup** summary card (labels from the type). Below 1024 px the summary card moves under the form.
- **Fields:**
  - Organization name (required, 2–80 characters).
  - Departments (chips + "Add department"; optional).
  - Classes (chips; at least 1, unique).
  - Working days (7 toggle buttons; at least 1).
  - Day starts (time).
  - Mark late after (minutes: 0–120, as a select of 5/10/15/20/30/45/60).
- **Removed for V1:** logo upload, City, Day ends, check-out toggle, parent alerts toggle (see A7, A8).
- **Actions:** **Back**, **Finish setup** → `POST /orgs/current/onboarding`.
- **States:**
  - Saving: "Setting up…".
  - Error: field errors from Zod; 409 "Setup was already finished" → go to Dashboard.
  - Success: Dashboard with a welcome toast "MarkIt is ready. Add your members next."
- **A11y:** chip remove buttons are labelled "Remove Physics"; the working-day buttons use `aria-pressed`.

## S4 Dashboard (Admin, Teacher) — F03
- **Purpose:** today at a glance and a quick path to action.
- **Header:**
  - Title "Dashboard". Subtitle on two separate lines: the date, and "Good morning, Ayesha" (no dot-joined text).
  - Search box "Search name, ID or roll no." — opens the matching member in Members (Admin only).
  - Primary button: Admin = **Open check-in kiosk** (new tab `/kiosk`); Teacher = **Start session**.
  - The notification bell is removed (no notifications in V1).
- **Row 1, stat cards:**
  - **Attendance rate** is the lead card: larger, on the brand gradient, with "Target 75%".
  - Then Present, Late and Absent cards. Each note says "vs yesterday" only when yesterday had sessions; otherwise "—".
  - On leave is shown inside the Absent card as "+3 on leave".
- **Row 2:**
  - **Live now** card: the live sessions (class, teacher, "32 / 45 in", **Open**).
  - **Attendance this week**: a bar chart Mon–Sat with % above each bar; today's bar is dark.
  - **By class** for an admin (by department if departments exist): horizontal bars with %, red below 75 %.
- **Row 3, Today's check-ins table:**
  - Tabs: All / Present / Late / Absent with counts.
  - Columns: Member (avatar + name + ID) · Class · Check-in time · Method (icon + QR / Code / Kiosk / Manual) · Status.
  - Absent people are listed with "—". 20 per page; **View all** goes to Attendance.
- **Search/filter/sort:** the tabs filter; the table sorts by time (newest first) or name. Pagination is 20 rows.
- **Teacher view:** the same layout, limited to their own classes. "By class" shows only their classes. The kiosk button becomes Start session.
- **States:**
  - Empty, no sessions today: the stats show 0, and the table empty state says "No one has checked in yet today" with **Start session** (Teacher) or **Open kiosk** (Admin).
  - Empty, new org with no members: one big card "Add your first members" with **Add member** and **Bulk upload**.
  - Non-working day: banner "Today is not a working day".
  - Loading: skeleton cards and table. Error: an error card per block (one failing block does not hide the others).
- **Responsive:**
  - Below 1024 px: stat cards 2×2, charts stacked.
  - Phones: cards 2×2, charts full width, the table becomes cards, the search becomes an icon that opens a full-screen search.
- **A11y:** charts have a visually hidden data table, and each bar has `aria-label="Tuesday 88 percent"`.
- **Data:** `GET /dashboard/today` already gives counts, rate, latest and live. The week chart, "by class", "vs yesterday" and the absent list are *needs API change* ([[04 Data Model]]).

## S5 Home (Member) — F07
- **Phone first.** On desktop, the same cards sit in a 2-column grid inside the sidebar layout.
- **Content:**
  - Greeting + avatar.
  - **My QR button** (big, at the top, primary): opens S7. There is **no Scan button**: the member never scans (new flow, 2026-11-29).
  - **Today card** (brand gradient), one per class today (a student can be in several):
    - Not marked yet: "You're not checked in yet", the class name and start time. Text: "Show your QR to your teacher".
    - Marked by a staff scan: "Present · 09:02 · BSCS 5th – A" (or orange "Late"). Refreshed live or on reload.
    - No class today: "No class today".
  - The small "My attendance QR" card is replaced by the My QR button and the My QR tab (S7). The personal QR does not rotate in V1 (static credential), so the Figma line "Refreshes every 30 sec" stays removed.
  - **This month**: 4 tiles: Present, Late, Absent, Rate (rate in red when below 75 %, with "Required: 75%").
  - **Leave** shortcut: "Apply for leave" and the pending count.
- **States:** loading skeleton; error card with Try again. A first-day empty state says "No attendance yet this month".
- **Bottom tab bar** (below 768 px, [[ADR-013 Member bottom tab bar]]): Home · **My QR** · History · Profile.

## S6 Today, Live session: Scanner + Roster — F12 (old QR panel) + new Scanner and Roster tabs
- **Who:** Admin (any class) and Manager (classes where their enrollment role is `MANAGER`).
- **Step 0, Today** (`/check-in` when nothing is open): the classes from the **schedule** for today.
  - Each card: class name, time (start–end), room, enrolled count, **Start**. A live class shows **Open** and a red LIVE chip.
  - **Start an extra session** for an unscheduled class (picks a class, uses the class timing).
  - Empty: "No class today" (or "You don't teach any class yet. Ask your admin to add you as a teacher.").
- **Header:**
  - Title "Live session". Subtitle: class · 09:00–10:00 · room.
  - Right: an orange chip "Ends in 38:12" (the session now has an end time from the schedule or the timing policy). **End session** (red).
- **Mode tabs: Scanner | Roster.** The selected tab is remembered per teacher. Scanner is the default on a laptop or tablet.
- **Scanner tab** (replaces the QR tab; no class code, no rotating QR):
  - **Input:** a camera viewfinder (front/back switch), **or** a USB/Bluetooth keyboard-wedge scanner that types the token and presses Enter. A small line says which input is active ("Camera on" / "USB scanner ready"). The text field that receives the scanner keeps focus.
  - **Result card** (large, under the viewfinder, for every scan; sound or vibration, with a mute toggle):
    - **Green:** "Ali Raza · Present · 09:02".
    - **Orange:** "Ali Raza · Late · 09:12".
    - **Blue:** "Already marked · 09:02".
    - **Red:** "Not in this class" (with **Mark anyway**), "Not a MarkIt card", "Card replaced, see the office", "Too early", "Session closed", "Account inactive".
  - **Counter:** "32 / 45 in".
  - The camera pauses 1.5 s after a read so one card is not scanned twice; a repeat shows blue.
  - **Camera blocked:** the card says "Camera is blocked" with steps, and points to the USB scanner or the Roster ([[ADR-008 HTTPS for phone camera]]).
  - No fabricated data: the result card shows only what `POST /scans` returns.
- **Roster tab** (new, the fast daily path; [[ADR-011 Roster mark all present]]):
  - Toolbar:
    - **Mark all present**: fills every *unmarked* member in the draft (scans, kiosk rows and approved leave are left alone).
    - Search by name or ID.
    - Filter chips: All / Not yet / Present / Late / Absent / Leave.
    - Sort: Roll no. (default) / Name / Check-in time.
  - Each row: checkbox, avatar, name, ID, time, method, and a **4-button segmented control P / L / A / Lv**. One tap changes the row **in the draft**; a changed row gets a blue left edge and a "changed" dot.
  - Bulk: select rows → **Mark selected as…** Present / Late / Absent.
  - Rows with approved leave are locked with a tooltip. Rows filled by a scan show the method icon; a teacher can still change them (saved with method Manual). A scan that arrives for a changed row shows "scanned 09:04" and keeps the teacher's choice.
  - Keyboard: ↑/↓ moves between rows; P / L / A sets the status; Space selects the row.
  - **Sticky save bar** (bottom of the roster) appears when there are changes:
    - Counts: "Present 41 · Late 2 · Absent 2 · Leave 0".
    - "3 unsaved changes".
    - Buttons **Discard** and **Save attendance**.
  - **Save confirmation** (modal): "Save attendance for BSCS 5th – A? 41 Present, 2 Late, 2 Absent." with **Cancel** and **Save**. Success: toast "Attendance saved"; the bar hides.
  - **Unsaved-changes warning:** leaving the page, switching class, closing the tab, or pressing **End session** with unsaved changes asks: "You have 3 unsaved changes." **Save** / **Discard** / **Stay**.
  - Save failure: the draft is kept, red toast "Couldn't save. Your changes are still here." + **Try again**.
- **Right column** (both tabs):
  - Progress card: "Checked in 32 / 45" + a green bar + chips Present 29 · Late 3 · Not yet 13.
  - Live list: tabs **Checked in (32)** / **Not yet (13)**; rows with avatar, name, "ID · 09:01", status badge.
  - New scans slide in at the top. An `aria-live="polite"` region announces "Ali Raza checked in".
  - Footer link: **Mark a student manually** (switches to the Roster tab with the search focused).
- **End session:** a modal. "End BSCS 5th – A? 13 students without a status will be marked Absent. Students with approved leave will be marked Leave." **Cancel** (default focus) and **End session** (red). Success: a toast and a summary page (Present / Late / Absent / Leave counts, **View register**, **Start another**).
- **States:**
  - Starting: "Starting…". A 409 says "This class already has a live session" with **Open it**.
  - Scan request fails (network): the result card is red "Couldn't reach MarkIt. Scan again." Nothing is saved on the device (offline is V2).
  - SSE disconnected: a small grey chip "Reconnecting…"; the list refetches when back.
  - Non-working day: an info banner.
  - Empty list: "No one has checked in yet. Scan a card or use Roster."
- **Responsive:**
  - Below 1024 px: the right column moves under the scanner.
  - Phones: the teacher can use the phone camera in the Scanner tab (large result card at the top); Roster is one tap away; the segmented control stays (44 px targets); bulk actions go in a bottom action bar.
- **Data:** `POST /sessions`, `/live`, `/manual`, `/end` exist; scanning uses `POST /scans` ([[API Endpoints]]). `/sessions/:id/qr` is not used. **Bulk save** (`POST /sessions/:id/manual-bulk { changes: [{userId, status}] }`, one transaction) is *needs API change* (D1).

## S7 My QR (Member) — new frame needed (replaces F08, F18, F19, F20)
- **Purpose:** the member shows their own QR to a teacher, admin or kiosk. The member never scans anything. The old student scan pages (F08 scan, F18 success, F19 expired, F20 already marked) are removed from V1.
- **Route:** `/my-qr`; the **My QR** tab on phones and the **My QR** button on Home (S5).
- **Layout (phone, full screen):**
  - Header: back, "My QR".
  - A white card, the QR as large as the width allows (at least 280 px, scannable from 30 cm). No rotation in V1.
  - Under it: name, ID (e.g. `BSCS-21-045`), the organization name, and the list of classes.
  - A hint: "Turn up your screen brightness". The page asks to keep the screen awake while open.
  - Buttons: **Print card** (opens the ID-card print view, same card as S12) and **Download PNG**.
- **States:**
  - Loading: QR skeleton. Error: "Couldn't load your QR" + **Try again** (`GET /me/qr`).
  - Card replaced by the admin: the screen shows the new QR on the next load; the old printed card stops working ("Card replaced" on scan).
  - Inactive account: "Your account is inactive. Ask your administrator."
- **Desktop:** the same content in a centred 420 px card inside the sidebar layout.
- **A11y:** the QR has the alt text "Your personal QR code for ID BSCS-21-045"; the buttons have visible focus.
- **Data:** `GET /me/qr`. The result of a scan is read on Home (S5) from the member's own attendance.

## S8 Kiosk — scanner-first (F05 is the old design; new frames needed)
- **Setup:** the first open asks for the **device key** (password field, saved on this device). The admin creates it in Settings → Devices (S23) and sees it once. A wrong or revoked key shows "Key not accepted".
- **Top bar:** logo, org name, the **device name** (from Devices), a live clock + date, **Exit kiosk** (asks for the key again).
- **Idle screen (scanner first):**
  - Title "Show your QR to the scanner".
  - A camera viewfinder (white corner brackets, scan line, "Camera active" chip), **or** a USB scanner that types the token and presses Enter (works with no driver; focus stays on a hidden input).
  - Below: **Type your ID instead** opens the **numpad** fallback (1–9, Clear, 0, ⌫, 72 px keys, letters from the keyboard, **Mark present**).
- **Result:**
  - A full-panel flash for 3 s, then idle.
  - Green: avatar, "Ali Raza", "Present · 08:42" (or orange "Late"), class or "Gate". **Not you? Undo** stays for 10 s with a shrinking bar ([[ADR-014 Kiosk undo and audit log]]). Undo removes only this check-in, from this device and session, and writes an audit-log row. After Undo: a grey panel "Check-in cancelled. Scan again." After 10 s the button is gone.
  - Blue: "Already marked at 08:42".
  - Red, with the reason from the server: "Not a MarkIt card", "Card replaced, see the office", "Account inactive, see the office", "Too early", "Session closed".
- **Session choice:** the server picks the class from the person's enrollments and the time; the result shows which class. Overlap: nearest start. No class now: the daily gate session ([[ADR-009 Kiosk gate session]]).
- **States:**
  - Offline: a red top bar "Not connected, check-ins won't save"; scanning is disabled (offline replay is V2).
  - Loading: "Marking…".
- **Responsive:** tablet landscape (1024+). In portrait, the numpad goes under the viewfinder. Result name 40/700, readable from 2 m.
- **A11y:** focus always returns to the scan input; results are announced in a live region.
- **Data:** `POST /scans` with `x-device-key`; `POST /checkins/kiosk/undo`.

## S9 Members — F13
- **Header:** "Members"; subtitle "2,340 students · 86 teachers · 4 admins"; actions **Print QR cards** (selected, or all filtered), **Bulk upload**, **+ Add member** (primary).
- **Tabs:** Students / Teachers / Admins, with counts.
- **Filters row:**
  - Search "Name, roll no. or email" (300 ms debounce).
  - Department select. Class select. Status: Active / Inactive / All.
  - **Clear filters** appears when any filter is set.
- **Table:**
  - Checkbox · Member (avatar, name, email) · Roll / ID · Department · Class (or "4 classes") · Role badge · Attendance (bar + %, red below 75 %, "—" for none) · Status (Active / Inactive) · ⋯
  - The ⋯ menu: Edit, Reset password, QR card, **Reissue QR card** (S24), Custom timing, Deactivate / Activate.
- **Sort:** Name, Roll / ID, Attendance %. **Pagination:** 20 per page, "Showing 1–20 of 2,340", page numbers with an ellipsis, prev and next.
- **Bulk actions** (a sticky bar appears when rows are selected; "12 selected"):
  - Print QR cards.
  - Add to class.
  - Deactivate (confirm: "Deactivate 12 members? They can't log in or check in. You can activate them again.").
  - Select-all selects the page, then offers "Select all 2,340".
- **States:**
  - Empty org: "No students yet" + Add member / Bulk upload.
  - Empty search: "No one matches 'ali raz'" + Clear filters.
  - Loading: 8 skeleton rows. Error: error card + Try again.
- **Permissions:** Admin only. The admin's own row has no Deactivate or role change.
- **Responsive:** below 1024 px the Department and Attendance columns hide. On phones: a card list (avatar, name, ID, class, status) with a ⋯ menu; filters go in a "Filters" sheet; the header actions become **+** and a ⋯ menu.
- **Data:** the list exists. The attendance % per member, the status filter, sort, bulk add-to-class and bulk deactivate are *needs API change*.

## S10 Add / edit member drawer — F14
- A right drawer (480 px; full screen on phones). Title "Add member" / "Edit Ali Raza"; subtitle "They'll get a login and a personal QR ID card."
- **Top segment:** Single member | Bulk upload (switches to S11).
- **Fields:**
  - Role (segmented Student / Teacher / Admin).
  - Full name (required, 2–80).
  - Roll number / ID (required for students, unique in the org; e.g. `BSCS-21-007`).
  - Email (optional for students, required for teachers and admins; unique).
  - Classes (multi-select chips; for a Teacher each class is "teaches"; for a Student "studies in").
  - Password (Add only; 8+ characters; **Generate** button; show/hide).
- **Edit only:** **Reset password** (sub-form), **Deactivate** (danger zone at the bottom; hidden for self).
- **ID card preview:** a live card (org, name, ID, class, QR placeholder until saved). Department and "Valid till" are not V1 (removed).
- **Not V1:** parent phone (removed, see A7).
- **Actions:** **Cancel**, **Save & generate QR** (Add) / **Save changes** (Edit). Unsaved changes on close ask "Discard changes?".
- **States:**
  - Saving: "Saving…". A 409 shows the field error "BSCS-21-007 is already used by Hassan Javed".
  - Success: the drawer closes, toast "Ali Raza added", **Show QR card**.
- **A11y:** focus is trapped in the drawer, Esc closes it, and focus returns to the opener.

## S11 Bulk upload — F14 tab
- **Step 1:** a drop zone "Drop an .xlsx file or **Choose file**". A **Download template** link (columns: Name, Role, Roll/ID, Email, Class, Password). Rules: max 500 rows, the class must already exist, an empty password means the ID is the first password.
- **Step 2, preview:**
  - Summary "482 ready · 18 with problems".
  - Tabs: Ready / Problems. Each problem row: Excel row number, name, the reason ("Class 'BSCS 9th' doesn't exist").
  - **Download problem rows** (.xlsx).
- **Step 3:** **Import 482 members** → progress → result "482 added · 18 skipped".
- **States:**
  - Wrong file type: "Use an .xlsx file".
  - Empty file: "This file has no rows".
  - More than 500 rows: "Split the file — max 500 rows".
- **A11y:** the drop zone is a button; the problem list is a table with row headers.

## S12 QR ID card — F14 preview
- A dialog with an ID-card sized card (85.6 × 54 mm ratio): org name + logo mark, name, ID, class, QR. **Print** and **Download PNG**.
- Bulk print (from Members) is an A4 sheet with 8 cards per page and cut marks.
- The member's own card opens from Profile and Home: view only, plus **Download**.
- **States:** loading (QR skeleton); error "QR couldn't be made" + Retry.

## S13 Classes (page) — was a Settings card (moved 2026-11-29)
- **Page "Classes"** (`/classes`, sidebar item for Admin). A department tree: departments as headings, classes under them (no-department classes under "Other"; sections nested under their parent class).
- Each row: class name, enrolled count, teacher names, next slot, **Open** (S22), ⋯ (Rename, Archive).
- **Add department** and **Add class** (name required and unique in the org; department picked from the table; optional parent class for a section).
- **Validation:** duplicate name gives "There's already a class called BSCS 5th – A".
- **Archive** (replaces Delete): confirm "Archive BSCS 5th – B? History is kept; new sessions can't start." **Move students** (term change) is in S22 → Enrolled.
- **States:** empty "No classes yet — add your first class"; loading; error.
- **Data:** `GET/POST/PATCH /departments`, `GET/POST/PATCH /groups` ([[API Endpoints]]).

## S14 Past sessions and session detail — new (style of F04/F13)
- **List** (`/attendance` for Admin and Manager):
  - Filters: Class, Month, Status (Live / Ended).
  - Table: Date · Class · Started by · Time · Present / Late / Absent / Leave counts (badges) · Rate. Sort by date (newest first).
  - Pagination: 20 per page.
- **Detail:** header (class, date, time, started by); the same Roster table as S6 (segmented P / L / A / Lv per row, bulk change, search, filter chips). Every change shows a toast "Saved" and can be undone.
- **States:**
  - Empty: "No sessions in November" + **Start session**.
  - Loading / error: standard.
  - Read-only for a teacher on a class they don't manage: not shown at all (server 404).
- **Phones:** the list becomes cards; the detail uses the phone roster from S6.

## S15 My history (Member) — F09
- **Header:** "My attendance" + a month switcher (‹ November 2026 ›; next is disabled for the future).
- **Rate card:** "94%" big, a green bar (red below 75 %), "Required: 75%".
- **Calendar grid:** 7 columns; day squares tinted Present / Late / Absent / Leave; today has a blue ring; non-working days are grey; there is a legend.
- **List:** "Today, 21 Nov · BSCS 5th – A · 08:12 AM" + a badge. Grouped by day.
- **States:** empty month "No classes recorded in October"; loading; error.
- **A11y:** each calendar cell is a button with `aria-label="21 November, Present, 08:12"`; the colour legend has text.

## S16 Reports · monthly register — F04
- **Header:** "Attendance Reports"; subtitle "BSCS 5th – A · November 2026"; **Export Excel** (primary). Export PDF is hidden (V2).
- **Filters:** Department → Class (required) · Month · Show (All / Short only) · search student.
- **Stat cards:**
  - Average attendance.
  - Working days ("Mon–Sat, 2–21 Nov").
  - Below 75% ("3 students", red).
  - Perfect attendance ("4 students").
- **Register card:**
  - Title "Monthly register" + a legend (P / A / L / Lv).
  - Grid: a sticky student column (avatar, name, ID); day columns only for days with sessions (day number + weekday letter; today in blue).
  - Cells are 24 px tinted squares with a letter (colour-blind safe).
  - Last columns: % and Status (Regular green / Short red).
  - Header row and student column are sticky. Sort by name, ID or %.
- **Export:** builds `register.xlsx` for the current filters; the button shows "Preparing…"; success shows a toast "Downloaded BSCS-5A-Nov-2026.xlsx".
- **States:**
  - No class picked: "Pick a class to see its register".
  - Month without sessions: empty state.
  - Loading: grid skeleton. Error: standard.
- **Permissions:** Admin (all classes), Manager (own classes only; others are not in the picker; the server returns 403).
- **Responsive:** the grid scrolls sideways with a sticky first column. On phones the stat cards are 2×2 and a "Summary" list (name, %, status) is the default, with a toggle to Grid.
- **Data:** register and xlsx exist; the stat cards can be computed from the register.

## S17 Leave requests (review) — F15
- **Header:** "Leave requests"; subtitle "Review and approve leave applications". The "Leave policy" button is not shown (no policy data in V1).
- **Tabs** (pills with counts): **Pending 4** · Approved 18 · Rejected 2. Filters: Class, Type, date range; search by name.
- **Request card:**
  - Avatar, name, "ID · Class · Student", a type chip (Sick red / Casual blue / Annual green / Other grey), and the time it was sent ("2h ago").
  - A calendar icon + the date range + a "2 days" chip; the reason in quotes.
  - **Reject** (secondary) and **Approve** (green, the success colour).
  - Approve confirm: "Approve 2 days for Ali Raza? 1 Absent day will become Leave."
  - Reject: an optional note.
- **Right column:** **On leave today** (avatars + type). The leave policy card and balances are not V1.
- **Bulk:** select pending cards → Approve selected / Reject selected (confirm with a count).
- **Sort:** newest first (default) / start date. Pagination: 20 per page.
- **States:**
  - Empty pending: "No requests waiting" (no emoji in UI text).
  - Empty other tabs: standard.
  - Error: standard.
  - Success: toast "Approved — Ali Raza is on leave 21–22 Nov".
- **Permissions:** Admin (all); Manager (members of their classes). The sidebar badge shows the pending count.
- **Teacher's own leave:** a Manager sees a 4th tab, **My leave**, which holds the S18 form and list. Their own requests go to an Admin.
- **Responsive:** one column; the right column moves above the list as a horizontal scroller.
- **Data:** exists; "2h ago" needs `LeaveRequest.createdAt`, and the reject note needs `reviewNote` (*needs API change*).

## S18 Apply for leave and my requests — F23
- **Form:**
  - Type as a segmented control (Sick / Casual / Annual / Other).
  - From and To side by side (date pickers; To ≥ From; From not more than 30 days back).
  - A live total "2 days (Tue – Wed)", counting working days only.
  - Reason (optional, max 500, with a counter).
  - "Goes to: your class teacher(s)".
  - **Submit request** (full width on phones).
- **Not V1:** "Sick leave left 6 of 8", medical-certificate upload, "classes missed".
- **My requests:** a list below, or the second tab: date range, type, status badge (Pending / Approved / Rejected), reviewer note. **Cancel** while Pending (*needs API change*).
- **States:**
  - Validation errors inline.
  - Saving: "Sending…".
  - Success: toast "Leave request sent" and the item appears as Pending.
  - Empty list: "You haven't asked for leave yet".
- **Permissions:** Member and Manager (for themselves). Admin does not apply ([[Roles & Permissions]]).

## S19 Settings — F16
- **Tabs (V1):** **Timing** · Custom timings · **Devices** · Roles. Classes moved to its own page (S13). The General, Notifications, Holidays and Billing tabs are V2 and hidden.
- **Timing card** (was Attendance rules): the **organization defaults** and the layers below it ([[Data Model]] → Timing layers).
  - Fields: Day starts, Day ends, Scans open before (min), Grace (min, counts as Present), Late cutoff (min), After the cutoff a scan counts as (Late / Absent, default Late), Scans close after end (min), Working days (7 toggles).
  - Each field shows the **effective value and where it comes from** ("15 min, from Department: Computer Science"). **Override for this department** and **Override for this class** (also in S22 → Timing) set a policy at that level; clearing a field means inherit. A session override is set when starting a session.
  - Not V1, so hidden: Require check-out, Minimum hours, QR refresh.
- **Custom timings card:** a list of people with their own timing (name, start, late after, days, **Edit**, **Clear**) + **Add custom timing** (search a person). Help text: "Use this for night shift or part-time people. Everyone else follows the rules above."
- **Devices tab:** S23.
- **Roles card:** read-only text. Admin: "Full access". Teacher: "Start sessions, scan student QR codes, mark manually, see own classes, approve leave". Student: "Show My QR, see own history, apply for leave". Each shows its count. No Edit in V1.
- **Save pattern:** the page header has **Discard** and **Save changes**. They are enabled only when something changed; leaving with unsaved changes asks first.
- **Validation:** at least one working day; a valid time; minutes are whole numbers 0–120.
- **States:** loading; error; success toast "Settings saved".
- **Permissions:** Admin only.
- **Responsive:** cards in 1 column below 1024 px; the tabs scroll sideways on phones.

## S20 Profile — F27
- **Card:**
  - Avatar (initials), name, "ID · Department", "Class · Organization" (each on its own line).
  - 3 tiles: Attendance % (green or red), Present days, Leaves.
  - **Show my ID card** (S12).
- **Attendance section:** **My leave requests** (pending count) → S18. The "Attendance certificate" item is not V1.
- **Account section:** Personal info (read-only: name, email, ID, classes; "Ask your admin to change these"). The Change password and Parent phone items are not V1 (A11).
- **Log out** (secondary, bottom).
- **Desktop:** the same content in a centred 640 px column, reached from the sidebar user card. Admin and Teacher get a smaller version (name, email, role, Log out).
- **States:** loading; error.

## S21 System pages (new)
| Page | Content |
|---|---|
| 404 | "This page doesn't exist" + **Go to dashboard** |
| No access | Redirect to `/` + toast "You don't have access to that page" |
| Session expired | Toast + redirect to `/login?next=…` |
| Server down | Top banner "Can't reach MarkIt. Retrying…" + **Retry**; it clears by itself when the server is back |
| Unexpected error | "Something went wrong" + **Reload** (error boundary) |

## S22 Classes detail — Enrolled / Schedule / Timing (new, 2026-11-29)
- **Header:** class name, department, section parent, teacher names, **Archive**.
- **Tabs:**
  - **Enrolled:** table of people (avatar, name, ID, role chip Student / Teacher, status). Add people (search or Excel import), remove, **Move students** to another class (bulk), change role. Counts in the tab label. API `PATCH /groups/:id/enrollments`.
  - **Schedule:** weekly slots as a list grouped by weekday: day, start, end, room, valid from–to; **Add slot**, edit, delete. A teacher can read it. API `/groups/:id/schedule`.
  - **Timing:** the class policy fields with the effective value and source for each ([[Data Model]]); clear a field to inherit. API `/timing-policies`.
- **States:** empty Enrolled "No one is enrolled yet" + Add people; empty Schedule "No weekly slots. Teachers can still start extra sessions."; loading; error.
- **Permissions:** Admin edits; Manager reads own classes.

## S23 Devices — Settings tab (new)
- **List:** name, kind (Kiosk / Fixed scanner / Staff phone), place or bound class, last seen ("2 min ago", red "offline" if long ago), status, ⋯ (Revoke).
- **Add device** (dialog): name (required), kind, room or class (optional). On save the **key is shown once** with a Copy button and the warning "You can't see this key again." Then the dialog closes.
- **Revoke:** confirm "Revoke Main gate? The kiosk stops working until you add a new device." The row stays, greyed, with "Revoked".
- **States:** empty "No devices yet. The kiosk needs one."; loading; error.
- **Data:** `GET/POST/DELETE /devices`.

## S24 Reissue card — dialog from Members (new)
- Opened from Members → row ⋯ → **Reissue QR card**.
- Text: "Reissue the QR card for Ali Raza? The old card stops working at once. Scans with it show 'Card replaced'." **Cancel** (default focus) and **Reissue** (red).
- Success: the new card opens in S12 with **Print**; toast "New card issued for Ali Raza". An audit row is written.
- Error: red toast, nothing changes.
- **Data:** `POST /members/:id/credential/reissue`.

## S25 Audit log (new)
- **Page** (`/audit-log`, Admin only). Header "Audit log", subtitle "Corrections, undo and card changes".
- **Filters:** action (Manual change / Kiosk undo / Card reissue), person, date range.
- **Table:** When · Who (person or device) · What (action) · About (member or session) · Before → After. Rows are read-only. 20 per page.
- **States:** empty "Nothing to show yet."; loading; error.
- **Data:** `GET /audit-log`.

Related: [[01 Plan]], [[03 Components]], [[04 Data Model]], [[05 Checklist]]
