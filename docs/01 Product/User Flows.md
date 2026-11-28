# User Flows

## 1. Admin first setup
Choose use case → organization details → dashboard (2 steps; "Finish setup" goes straight to the dashboard)
(Figma screens 01, 10, 03). The old "Invite team" step (screen 11) was removed: there are no invites or join links, admins add members from Members ([[ADR-005 No public signup]]).

## 1b. Custom timing for one person
Settings → Attendance rules → **Custom timings** → Add custom timing → pick a person → set day start, "late after" and working days. Anyone without a custom timing follows the organization timing ([[ADR-006 Custom timing per person]]).
(Figma screen 16)

## 2. Class check-in (main loop)
1. Teacher opens **Live session**, picks class → server creates a `Session`
2. Screen shows QR. QR contains a short-lived token (valid 30 sec), and a new one is generated every 30 sec
3. Student opens app → **Scan** → camera reads token → `POST /checkins`
4. Server checks: token valid? student in this class? already marked? → saves `Attendance` (PRESENT or LATE)
5. Teacher's list updates live; student sees the success screen
(Figma screens 12, 08, 18, 19, 20)

Fallback: student types the **class code** (e.g. DS-204) instead of scanning.

## 3. Kiosk check-in
Kiosk screen → member types ID / roll number → marked present → green toast
(Figma screen 05)

## 4. Leave
Member applies (type, dates, reason, file) → admin/teacher approves → that day shows LEAVE in the register
(Figma screens 23, 15)

## Error states to handle
- QR expired / invalid → "Scan again"
- Already marked → show the earlier time
- Not a member of this class → "This code is for another class"
- No internet → show an error (offline saving is V2)
