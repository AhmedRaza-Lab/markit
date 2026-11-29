# MVP Scope

Goal: the smallest version that works end-to-end, which we can demo on Upwork and give to a first school or college.

**Flow change 2026-11-29:** every member has their **own QR**; the teacher, admin or kiosk **scans it**. Members no longer scan a class QR. See [[Revised Flow Plan]] and [[ADR-015 Staff scan student QR]].

## ✅ Version 1 (build now)
| # | Feature | Notes |
|---|---------|-------|
| 1 | Login + roles | Admin, Teacher/Manager, Member (student or employee). Email or ID + password. No public signup: first admin from the seed, other users added by the admin ([[ADR-005 No public signup]]) |
| 2 | Organization setup | 2-step onboarding (use case → organization details) that ends on the dashboard. Type (School / College / Office / Other), name, departments, classes, start time, "late after" time. No invite step. |
| 2b | Custom timing per person | In Settings: a person can have their own day start, "late after" and working days (night shift, part-timer). Others follow the layered timing ([[ADR-006 Custom timing per person]]) |
| 2c | Departments | A real table (not free text). Classes belong to a department |
| 3 | Members | Add one member, upload many from Excel, each member gets a personal QR (a credential) |
| 3b | Reissue card | Admin replaces a lost or shared QR card. The old one stops working |
| 3c | Classes and enrollments | A student can be in many classes. Each enrollment has a role (student or teacher). Optional sections under a class |
| 3d | Schedules | Weekly timetable per class: day, start, end, room |
| 3e | Timing policies | Start, end, opens-before, grace, late cutoff, after-cutoff, closes-after-end, working days. Set per organization, department, class, schedule slot or session. The server decides Present / Late |
| 4 | Live session (teacher) | Teacher starts a class session (from today's schedule, or an extra one) → the screen is a **scanner** (camera or USB scanner) + the Roster. Each scan shows a green / orange / blue / red result card |
| 5 | Check-in (member) | The member shows **My QR** (app or printed card). Staff scan it. Result shows on the member's Home. Roster is the fallback for people without a card |
| 6 | Kiosk | Gate/office/door screen: scanner-first ("Show your QR"), numpad fallback, per-device key, **Undo** for 10 s |
| 6b | Devices | Admin registers each kiosk/scanner: name, place, its own key (shown once), last seen, revoke. Replaces the shared `KIOSK_KEY` |
| 7 | Admin dashboard | Today: present, absent, late, rate + today's check-ins table |
| 8 | Reports | Monthly register per class, % per member, "Short" if below 75%, export Excel |
| 9 | Leave requests | Member applies, admin/teacher approves or rejects |
| 10 | Audit log | Admin sees manual corrections, kiosk undo and card reissues: who, what, when, before → after |

## ⏳ Version 2 (later)
- Student self check-in (phone scans a class QR) as an optional organization setting
- Rotating in-app QR (stops screenshot sharing) and NFC cards
- Offline scan saving + replay (V1 shows an error when offline)
- Campus as a level in use (the table exists in V1, empty)
- Nightly job that creates sessions from schedules, and auto-end of sessions
- Fixed scanners that talk to a device API directly (V1 USB keyboard-wedge covers simple hardware)
- Combined sessions (one lecture for several sections), ScanEvent partitioning by month
- Check-out + working hours + overtime (needed for offices)
- Notifications: SMS / WhatsApp / email alerts to parents and managers
- Holidays calendar
- Forgot password with OTP (V1: admin resets password)
- Native mobile app (V1 is a mobile-friendly web app)

## ❌ Not doing
- Location / GPS / map check — see [[ADR-001 No location check]]
- Dark mode
- Face recognition, biometric devices
- Public signup / self-service organization creation, invite emails and join links ([[ADR-005 No public signup]])
- Deployment / hosting for now ([[ADR-004 Local only for now]])

## Removed from the V1 UI
The rotating class QR, the secret class code and the student scan pages. The API routes stay until V2 decides ([[ADR-015 Staff scan student QR]], [[ADR-012 Class code and class label]]).

## Definition of done for V1
A teacher starts a session and **scans 3 students' QR codes** (one on time, one late, one from another class who gets a red "Not in this class"). The kiosk marks a fourth student and Undo works. The admin sees them on the dashboard, a lost card is reissued, and the monthly report exports to Excel.
