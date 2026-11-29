# User Flows

Updated 2026-11-29 for the new flow: **staff scan the member's QR** ([[Revised Flow Plan]], [[ADR-015 Staff scan student QR]]).

## 1. Admin first setup
Choose use case → organization details → dashboard (2 steps; "Finish setup" goes straight to the dashboard)
(Figma screens 01, 10, 03). The old "Invite team" step (screen 11) was removed: there are no invites or join links, admins add members from Members ([[ADR-005 No public signup]]).

## 1b. Custom timing for one person
Settings → Attendance rules → **Custom timings** → Add custom timing → pick a person → set day start, "late after" and working days. Anyone without a custom timing follows the layered timing ([[ADR-006 Custom timing per person]]).
(Figma screen 16)

## 1c. Admin setup for scanning
Do these in order. Each step feeds the next.
1. **Departments** — add them (Settings or onboarding).
2. **Classes** — create a class under a department. Optional sections under a class.
3. **Enrollments** — add students and teachers to the class (add one, Excel import, or "Move students").
4. **Schedule** — Classes → a class → **Schedule** tab: weekly slots (day, start, end, room).
5. **Timing** — Settings → Timing: organization defaults, then optional overrides for a department or a class. The screen shows the **effective** value and where it comes from.
6. **Devices** — Settings → Devices → Add device: name, place, optional class. The key is shown **once**; copy it to the kiosk.
7. **Cards** — Members → select → **Print QR cards**. Lost card: row menu → **Reissue QR card**.

## 2. Class check-in (main loop)
1. **Student** has a QR: in the app (**My QR**) or on a printed card.
2. **Teacher** opens **Today**: the classes from the schedule. Taps **Start** (or **Open** if live). For an unscheduled class: **Start an extra session**.
3. The **Live session** screen opens on the **Scanner** tab: camera, or a USB scanner that "types" the code.
4. The student shows the QR. The teacher scans: `POST /scans`.
5. The server checks: card valid? student active? enrolled in this class? already marked? within the timing window? It saves a `ScanEvent` and, on the first valid scan, an `Attendance` row (PRESENT or LATE).
6. The result card shows at once, with a sound: **green** Present, **orange** Late, **blue** already marked, **red** a reason.
7. The counter ("32 / 45 in") and the Roster update live. The student's Home shows "Present · 09:02".
8. Students without a card or phone: the teacher uses the **Roster** (Mark all present, then change exceptions; [[ADR-011 Roster mark all present]]).
9. **End session**: unmarked members become Absent (or Leave if approved).
(Figma: new frames needed; old frames 08, 12, 18, 19, 20 are the old flow, see [[Figma Gap List]])

## 3. Student: My QR
Home → **My QR** (full screen, name, ID, classes, "turn up brightness") → **Print card** or **Download PNG**. After a scan, Home shows the result. No camera, no class code.

## 4. Kiosk check-in
1. Admin registers the device ([[#1c. Admin setup for scanning]], step 6). The kiosk stores its own key.
2. Idle screen: "Show your QR to the scanner" (camera or USB scanner). The numpad stays as a fallback for typing the ID.
3. On a scan the server picks the session ([[Data Model]] → "Which session does a scan belong to?"), then shows a full-panel result for 3 s.
4. **Undo** stays for 10 s ([[ADR-014 Kiosk undo and audit log]]), then the kiosk is idle again.
(Figma screen 05 is the old kiosk; new scanner frames needed)

## 5. Leave
Member applies (type, dates, reason, file) → admin/teacher approves → that day shows LEAVE in the register
(Figma screens 23, 15)

## 6. Lost card
Admin → Members → row menu → **Reissue QR card** → confirm → the old card is revoked and a new one is made → print it. A scan with the old card shows red "Card replaced, see the office". The action is written to the audit log.

## Error states to handle
- Unknown QR → red "Not a MarkIt card"
- Card replaced (revoked) → red "Card replaced, see the office"
- Already marked → blue, shows the earlier time
- Not enrolled in this class → red "Not in this class" with **Mark anyway** (teacher; manual, audit-logged)
- Too early / session closed → red with the reason; nothing is marked
- Account inactive → red "Account inactive"
- Camera blocked → switch to the USB scanner or the Roster
- No internet → show an error (offline saving is V2)
