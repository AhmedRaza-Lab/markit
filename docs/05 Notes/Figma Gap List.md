# Figma Gap List

Written 2026-11-25 after the owner said the built pages look "totally different" from Figma ([[Feedback Log]]). Then the owner said: **do not build anything, only notice and document.** So this file is a record of differences, nothing here is fixed yet. No code was changed for this (a few API/UI changes started for the polish were reverted, see the end).

Figma file: `on0vNAQh8bBKWpo5ooTY5O`. Reference screenshots of the frames are saved in `docs/05 Notes/figma-refs/` (names below). The pages compared are the ones built in Weeks 3–4 (they were built from the roadmap text, **not** from Figma).

**Rule for next time:** open the Figma frame first, build to match it, write any difference here.

## Shared look (seen on every desktop frame)
- Page background `#F6F8FC`, white cards with 1 px border `#E3E8F2`, card radius about 12 px, no shadows. Same as our tokens, but the built pages use smaller cards, less padding (Figma card padding about 20–24 px) and smaller headings.
- **Page header**: title 28–32 px bold, grey subtitle under it ("Saturday, 21 November 2026 · Good morning, Ayesha"), action buttons on the right (white outlined "Full screen" / "Export PDF", blue primary). Built pages have a title only.
- **Status pill**: small rounded box (radius about 6 px) with a **1 px coloured border**, a pale tint fill, a round coloured icon (smile / clock / frown) and the word. Green = Present, orange = Late, red = Absent, blue = Leave. Built pages use plain filled round pills without icon or border.
- **Avatars**: round initials in soft colours (blue, green, orange, purple, red, sky), different per person, next to names in every list. Built pages have none.
- **Stat cards**: a tinted rounded square with an icon + the label on one line, big number (about 32 px) below, a coloured note line ("+3.2% vs yesterday" green, "+12 vs yesterday" orange, "-1.1%" red). Built cards are plain text.
- **Table head**: small grey upper-case labels (MEMBER, DEPARTMENT, CHECK-IN, METHOD, STATUS) on a light grey strip with a bottom border. (The old [[Design Audit]] wanted sentence case, but Figma has upper case, and Figma wins.)
- **Filter chips**: "All 2,340 / Present / Late / Absent" as pills, the active one dark navy (`#0B1530`) with white text.
- **Sidebar**: org card says "College · 2,340 members" (ours: only the type). Teacher menu in Figma is Dashboard, **Live session**, **My classes**, Attendance, Leave requests (red badge), Reports. Admin menu: Dashboard, Check-in, Members, Attendance, Leave requests, Reports, Settings. The leave badge is **red** with white number (ours is blue). User card at the bottom shows name + role ("Admin", "Teacher").
- Icons are a consistent line set (about 20 px). The built app has only 9 icons and uses text/emoji symbols (✓, !) on the new pages.

## Page by page
### 03 Admin Dashboard (`figma-refs/dashboard.png`)
| Figma | Built |
|---|---|
| Header: title, date + greeting, **search box** ("Search name, ID or roll no..."), **bell button**, blue **"Open check-in kiosk"** button | title + date only |
| 4 cards: Present today (1,872, "+3.2% vs yesterday"), Absent today, Late arrivals, Attendance rate ("Target 85%") | 5 plain cards (Present, Late, Absent, On leave, rate) |
| **"Attendance this week"** bar chart (Mon–Sat, % above each bar, today's bar dark blue, others light blue) with a "This week" dropdown | missing |
| **"By department"** card: horizontal bars with % (red when low) and "View all" | missing |
| **"Today's check-ins"** table: tabs All / Present / Late / Absent with counts, avatar + name + ID, department, check-in time, method with icon (QR scan / ID entry), status pill, "View all →" | simple 4-column table, no tabs, no avatars, no department, shows only people who checked in |
| Absent people appear in the table with "—" for time and method | not shown |

### 12 Teacher – Live session (`live.png`)
| Figma | Built |
|---|---|
| Title "Live session", subtitle "BSCS 5th – Section A · Data Structures · Room 204 · 09:00 – 10:00 AM" | class name only |
| Right of the header: orange **"Ends in 38:12"** chip, white **Full screen**, red **End session** | Back + End session |
| Big white card: red **LIVE** chip + "Students scan this code to mark attendance", QR inside a rounded bordered box, refresh icon + **"New code in 24s – screenshots won't work"** with a **blue progress bar**, a grey box with **CLASS CODE DS-204** (big) and "Can't scan? MarkIt app → Check-in → Enter code" | QR with a small countdown text, class code under it |
| Right top card: "Checked in **32** / 45 students checked in", green progress bar, chips "Present 29", "Late 3", "Not yet 13" | 5 count chips |
| Right bottom card: tabs **Checked in (32)** / **Not yet (13)**, rows with avatar, name, "ID · 09:01 AM", status pill; footer link **"Mark a student manually"** | one list of everyone with a dropdown per person |
| Code format "DS-204" (letters-number) | our code is 6 random characters (e.g. ABA8VC). Decision needed: keep random 6 characters (safer) or the Figma style |
| Menu item called "Live session" for teachers | "Check-in" |

### 04 Attendance Reports (`reports.png`)
| Figma | Built |
|---|---|
| Title "Attendance Reports", subtitle (class · month), **Export PDF** (white) and **Export Excel** (blue) | Export Excel only (PDF is not in V1 scope, see below) |
| Filter row with small labels: Department, Class / Semester, Month, Show (All students), **search box** | class + month only |
| 4 cards: Average attendance (86.4%), Working days (18, "Mon–Sat, 2–21 Nov"), Below 75% ("1 student", red note), Perfect attendance ("4 students") | missing |
| "Monthly register" card with a legend (Present / Absent / Late / Leave) at the top right | no card title, legend as small text below |
| Day headers show the day number **and the weekday letter**, today in blue; cells are tinted rounded squares (P green, A red, L orange, Lv blue) about 24 px | similar idea, smaller, no rounded squares, weekends shown as grey columns (Figma lists only the days with sessions) |
| Last columns: **%** and **STATUS** pill ("Regular" green / "Short" red, with the % in red) | % and a Short badge in one column; no "Regular" |
| Header cells and student column on a light strip | plain white |

### 15 Leave requests (`leave.png`)
| Figma | Built |
|---|---|
| Subtitle "Review and approve leave applications from students and staff", **"Leave policy"** button | none |
| Tabs as pills with counts: **Pending 4** (dark), Approved 18, Rejected 2 | plain tabs, no counts |
| Request cards: avatar, name, "ID · Department · Student", coloured **type chip** (Sick = red, Casual = blue, Annual = green), "2h ago"; calendar icon + bold date range + grey "2 days" chip + "Sick leave left: 6 of 8 days"; the reason in quotes; **medical-certificate file chip**; **Reject** (white) and green **Approve** | one text row with two small buttons |
| Right column: **"On leave today"** (3 people with avatar and leave type), **"Leave policy"** card (days per year per type, orange note "Sick leave over 2 days needs a medical certificate") | missing |
| Approve button is **green** | ours is blue |

### 05 Check-in Kiosk (`kiosk.png`)
| Figma | Built |
|---|---|
| White top bar: logo, divider, org name, "Kiosk · Main Gate", **live clock "08:42 AM" and date**, **Exit kiosk** button | none |
| Left card **"Scan your QR code"** with a navy camera box, white corner brackets, green scan line, "Align the QR inside the frame", green "Camera active" chip | no camera on the kiosk (ID typing only) |
| Right card **"Or enter ID / Roll number"** with a big input (blue border), **numpad 1–9, Clear, 0, backspace**, blue **"Mark present"** button | one big input |
| Bottom green result bar: check icon, avatar, "Ali Raza marked Present", "ID · Department · time · via QR scan", **"Not you? Undo"** | full-screen green flash, no Undo |
| Page background `#F6F8FC`, cards white | white / grey |

### Mobile member screens (390 × 844)
- **07 Home & My QR** (`home.png`): greeting "Good morning, Ali Raza" with avatar + bell; blue rounded card "Today · Sat, 21 Nov / You're not checked in yet / Data Structures · 09:00 AM · Room 204" with a white **"Scan to check in"** button; card **"My attendance QR"** with the person's own QR and an ID chip, "Refreshes every 30 sec · Brightness up for faster scan"; **THIS MONTH** four tiles (16 Present green, 1 Late orange, 1 Absent red, 94% Rate blue); **bottom tab bar Home / Check-in / History / Profile**. Built: the desktop sidebar layout and four plain cards, no personal QR on the home screen, no bottom tabs. (Note: the personal QR API for members does not exist yet, only the admin one.)
- **08 Scan QR** (`scan.png`): full dark-navy screen, round back arrow + "Scan class QR", white corner brackets with a green scan line, "Point at the QR code shown by your teacher", **white bottom sheet** "Can't scan? Enter class code" with the field "e.g. DS-204" and blue **Mark attendance**. Built: white page with the camera box and a form.
- **18 Success** (`ok.png`): mint-green full screen, big green circle with check, "You're marked Present!", "Data Structures · Room 204", detail card (Time, Teacher, Method), pill "Present · This month: 17 of 18 classes", buttons **Done** (blue) and **View my history**. Built: small white card, no detail rows.
- **19 Expired** (`expired.png`) and **20 Already marked** (`already.png`): the dark scan screen stays behind, a white bottom sheet slides up with an icon in a tinted circle (red "!" / blue check), title ("This QR code has expired" / "You're already marked"), explanation, and buttons ("Scan again", "Enter class code instead" / "OK, got it") and, for already marked, the class + time + pill. Built: one generic card with "Try again".
- **09 History** (`history.png`): title + month with arrows, **rate card** (94% big, green progress bar, "Required: 75%"), **calendar grid** with green/orange/red day squares and a blue ring on today, legend dots, list "Today, 21 Nov · Data Structures · 08:12 AM" with pill. Built: only a list.
- **23 Apply for leave** (`applyleave.png`): three **segmented buttons** Sick / Casual / Other (selected = blue border), a "Sick leave left 6 of 8 days" bar, From / To side by side, "Total: 2 days (Tue – Wed) · 4 classes missed", Reason text area, dashed **"Attach medical certificate"** box, "Goes to Prof. Imran Shah (class teacher)", full-width blue **Submit request**. Built: stacked form with a type dropdown.

## Not built on purpose (no data, not in V1, or the owner left it out)
Check this list with the owner: it is possible that Figma should win for some of these.
- Export PDF, Leave policy card and leave balances ("6 of 8 days"), medical-certificate upload, "2h ago" time stamps (leave requests have no created date yet), "Target 85%", notification bell, "My classes" page, "Profile" tab, Offline screen, Forgot password, Office check-out dashboard (V2 in [[MVP Scope]]), month-vs-month deltas.
- Camera on the kiosk screen (Figma shows it; MVP scope says the kiosk is ID entry only, so the roadmap did not include it).

## Other differences noticed
- The Figma class code looks like `DS-204`; the built code is 6 random letters/digits. 
- Figma "Absent" rows exist in "Today's check-ins" even when the person never checked in; ours only lists people who checked in.
- Figma shows "Section A · Data Structures · Room 204". We have no subject or room fields in the data model.
- Weeks 1–2 pages (Login, Onboarding, Members, Add-member drawer, Settings) were built with Figma frames in mind, but **have not been re-checked side by side yet**. To do when the owner asks.

## Where each gap is fixed in the design spec (2026-11-28)
The target design for every gap above is now written in [[02 Screens]] (part of [[00 Design Spec]]):
- Shared look: [[03 Components]] (tokens, status badge, avatar, stat card, page header, chips, table)
- Sidebar: [[01 Plan]] → Navigation; [[03 Components]] #26
- 03 Dashboard → S4
- 12 Live session → S6 (plus the new Roster tab)
- 04 Reports → S16
- 15 Leave → S17
- 05 Kiosk → S8
- Mobile 07 → S5; 08, 18, 19, 20 → S7; 09 → S15; 23 → S18; 27 → S20
- Weeks 1–2 pages: 01, 10 → S2, S3; 13 → S9; 14 → S10–S12; 16 → S19
- Not V1: the list in [[04 Data Model]] → "Shown in Figma but not V1"

## Old flow frames (2026-11-29)
The flow changed: staff scan the member's QR ([[Revised Flow Plan]], [[ADR-015 Staff scan student QR]]). These frames show the **old** flow and must be marked as old in Figma (not deleted yet):
| Frame | Why it is old |
|---|---|
| 08 Scan QR | The student scans a class QR; the student no longer scans |
| 12 Teacher – Live session (QR panel) | Shows the rotating class QR and class code. The header, progress card and checked-in list can stay |
| 18 Success | Student scan result |
| 19 Expired | Student scan result (rotating QR) |
| 20 Already marked | Student scan result |
| 05 Check-in Kiosk | ID typing + numpad only; needs the scanner-first design (the camera box is now wanted) |
| 07 Home & My QR | Has "Scan to check in" and the 30-second refresh line; needs the My QR button |

**New frames needed** (specs in [[02 Screens]]):
- My QR (S7), also the Home change (S5)
- Teacher Scanner tab with result cards green / orange / blue / red (S6)
- Kiosk scanner idle, result and Undo (S8)
- Classes detail: Enrolled / Schedule / Timing (S22)
- Devices (S23)
- Also small: Reissue card dialog (S24), Audit log (S25), Today list from the schedule (S6)

## Frames to draw from code (2026-11-29)
The frontend for the new flow was built first from the spec (owner decision, see [[Frontend Rework Status]]). These built screens still need Figma frames:
| Screen (route) | Notes |
|---|---|
| My QR (`/my-qr`), Student Home with My QR card and today timing | Phone, 390 px |
| Today (`/today`) and Start dialog | List by time, today-only timing fields |
| Live session: Scanner + Roster tabs, result card in 4 colours, recent scans | Laptop and phone |
| Kiosk: setup, idle scanner, result with Undo bar | Tablet landscape |
| Classes list, Class detail (8 tabs) | Timing tab with the timeline bar |
| Attendance list, session records, record drawer, correction dialog | |
| Students list and drawer, student report drawer | |
| Reports (7 types) and print layout | |
| Staff dashboard and teacher "My day" | |
| Settings: Organization, Default timing, Departments, Devices (key once), Audit log | |
| Reissue card dialog | |

- **Teachers** (admin, `/teachers`, 2026-11-29): table with search, status, row menu; Add / Edit drawer. Copies the Students pattern.
- **Leave, teacher** (2026-11-29): "Review" and "My leave" tabs.

## Polish checklist (nothing done yet)
- [ ] Shared UI: icon set, avatars, bordered status pills, tinted stat cards, page header with subtitle + buttons, navy filter chips
- [ ] Sidebar: org member count, teacher menu names, red leave badge, role label
- [ ] Member layout with bottom tab bar (Home, Check-in, History, Profile)
- [ ] 03 Dashboard
- [ ] 12 Live session
- [ ] 04 Reports
- [ ] 15 Leave requests
- [ ] 05 Kiosk
- [ ] 07 / 08 / 09 / 18 / 19 / 20 / 23 member screens
- [ ] Re-check Weeks 1–2 pages against 02, 10, 13, 14, 16

## Housekeeping
- During this review I started a few changes (new icon / avatar / page-header components, a bigger dashboard API, a member QR endpoint, leave counts) and **reverted all of them** when the owner said not to build. Code is the same as at the end of Week 4. Checked: API and web both type-check.

Related: [[Feedback Log]], [[Roadmap]], [[Design Audit]], [[Session Handoff]]
