# MVP Scope

Goal: the smallest version that works end-to-end, which we can demo on Upwork and give to a first school or college.

## ✅ Version 1 (build now)
| # | Feature | Notes |
|---|---------|-------|
| 1 | Login + roles | Admin, Teacher/Manager, Member (student or employee). Email or ID + password. No public signup: first admin from the seed, other users added by the admin ([[ADR-005 No public signup]]) |
| 2 | Organization setup | 2-step onboarding (use case → organization details) that ends on the dashboard. Type (School / College / Office / Other), name, departments, classes, start time, "late after" time. No invite step. |
| 2b | Custom timing per person | In Settings: a person can have their own day start, "late after" and working days (night shift, part-timer). Others follow the organization timing ([[ADR-006 Custom timing per person]]) |
| 3 | Members | Add one member, upload many from Excel, each member gets a personal QR |
| 4 | Live session (teacher) | Teacher starts a class session → screen shows a QR that changes every 30 sec + a class code |
| 5 | Check-in (member) | Scan the session QR with the phone camera, OR type the class code. Marks Present / Late |
| 6 | Kiosk | Gate/office screen: member types ID or roll number → marked present |
| 7 | Admin dashboard | Today: present, absent, late, rate + today's check-ins table |
| 8 | Reports | Monthly register per class, % per member, "Short" if below 75%, export Excel |
| 9 | Leave requests | Member applies, admin/teacher approves or rejects |

## ⏳ Version 2 (later)
- Check-out + working hours + overtime (needed for offices)
- Notifications: SMS / WhatsApp / email alerts to parents and managers
- Holidays calendar
- Offline scan saving + sync
- Forgot password with OTP (V1: admin resets password)
- Native mobile app (V1 is a mobile-friendly web app)

## ❌ Not doing
- Location / GPS / map check — see [[ADR-001 No location check]]
- Dark mode
- Face recognition, biometric devices
- Public signup / self-service organization creation, invite emails and join links ([[ADR-005 No public signup]])
- Deployment / hosting for now ([[ADR-004 Local only for now]])

## Definition of done for V1
A teacher starts a session, 3 students scan with their phones, the admin sees them on the dashboard, and the monthly report exports to Excel.
