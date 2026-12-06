# Pending Tests (by hand)

Things that were built but not tried by a human yet. Tick them when done. Last updated 2026-11-25.

- [ ] **Camera scan, laptop**: teacher starts a session at `/check-in`, student (`BSCS-21-001`) opens `/check-in` on `http://localhost:5173`, allows the camera and scans the QR on the teacher's screen → "marked present"
- [ ] **Camera scan, phone**: `npm run dev:phone` in `apps/web`, open `https://<laptop-ip>:5173` on the phone (same Wi-Fi), accept the certificate warning, scan → see [[ADR-008 HTTPS for phone camera]]
- [ ] Excel file picker in Members → Bulk upload (choose a real `.xlsx`)
- [ ] QR card: Print and Download PNG (Members → QR)
- [ ] Sidebar layout on a phone (menu opens/closes)
- [ ] Excel export: open the downloaded `.xlsx` in Excel (colours, frozen name column)
- [ ] Kiosk with a real barcode/QR scanner (it types the ID and presses Enter)


## Design System v2 checklist (2026-12-06)
Run `npm.cmd run dev`, then `npm.cmd run seed:testers` (moves "Test Class" to now). Logins are in `README.md`. For every item, check it on desktop and on a phone (`npm.cmd --prefix apps/web run dev:phone`).

**Admin (`test.admin@markit.local`)**
- [ ] Today → Start "Test Class" → Roster → set statuses → **Save attendance** → numbers update on the session and the dashboard
- [ ] Session records → open a row → **Correct** with a reason → history shows the change
- [ ] End the session → not-yet students become Absent; dashboard trend shows today
- [ ] Students → **Add student**, edit, deactivate; **Import from Excel** with a real `.xlsx`
- [ ] Classes → New class, edit Schedule and Timing, Archive (on a test class only)
- [ ] Settings → Devices → **Register device**, copy the key; Departments add / rename
- [ ] Leave → Approve one request, then **Undo** on the dashboard within 10 minutes; try Undo after 10 minutes (should refuse)
- [ ] Print: a student QR card, the session records, the register; Export CSV and Excel open correctly

**Teacher (`test.teacher@markit.local`)**
- [ ] Dashboard shows "My day"; Start / Open buttons work
- [ ] Scan a student's My QR with the **phone camera** and with a **USB scanner** (Present blue, Late amber, Already marked grey, wrong class red)
- [ ] Review a student's leave request

**Student (`TEST-001`, password `password123`)**
- [ ] Home: "This month" card, Today card, recent classes; phone bottom tab bar
- [ ] My QR → Show full screen, **Print card**, **Download PNG**
- [ ] Leave → submit a request; it appears in the teacher's and admin's list

**Kiosk and onboarding**
- [ ] `/kiosk` → paste `dk_test_gate_2026` → scan a card → result panel → **Undo** within 10 s; numpad fallback
- [ ] Onboarding: on a fresh test organization only (`npm.cmd run seed` on a spare database), walk both steps to the dashboard

**Everywhere**
- [ ] Safari and Firefox; keyboard only (Tab shows the light-blue focus ring); a screen reader on the dashboard and the session page

Related: [[Session Handoff]], [[Roadmap]], [[All Pages Redesign Report]]
