# ADR-015: Staff scan the student's QR (not the other way round)

**Date:** 2026-11-29 · **Status:** Accepted 2026-11-29 (owner accepted all proposals B1–B8 in [[Revised Flow Plan]])

## Decision
- Every student/member has their **own QR credential**: in the app ("My QR") and as a printed card.
- **Teachers, admins and kiosks/fixed scanners scan it.** One API endpoint `POST /scans` serves all of them.
- The teacher's rotating session QR and the student class code are **removed from the V1 UI**. The old student self check-in may come back in V2 as an org setting.
- Status (Present / Late / …) is decided **on the server** from layered timing policies (org → department → class → schedule → session, with per-person exceptions from [[ADR-006 Custom timing per person]]).
- Every scan is stored as an append-only **ScanEvent**; the final result per (session, person) stays in **Attendance**.

## Why
- The owner's words (2026-11-29): "The scanner should be entirely on the teacher/admin/kiosk side. Each student/member should have their own actual QR code on the student side."
- It works with cheap USB/Bluetooth scanners and future fixed scanners, and with students who don't have a smartphone (printed card).
- The teacher sees who was scanned, which reduces "check in from home" without needing a rotating code.

## Consequences
- **Replaces** the student-scan flow behind Roadmap steps 15, 17 and 19 and the design screens S6 (QR tab) and S7.
- **Supersedes** [[ADR-012 Class code and class label]] for the secret class code. The class label (e.g. `DS-204`) stays as a display name.
- **Schema grows:**
  - New tables: Department, Enrollment, Credential, TimingPolicy, ScheduleSlot, Device, ScanEvent, AuditLog.
  - Organization gets a timezone.
- **Static printed QR can be photographed.** Mitigated by teacher eyes + "Reissue card", with a rotating in-app QR in V2.

## Accepted choices (B2–B8)
- **B2:** Student self-scan and the class code are removed from the V1 screens. The API stays until V2 decides.
- **B3:** A static printed QR is OK for V1, plus **Reissue card**. Rotating in-app QR is V2.
- **B4:** Org setting `afterCutoff`, default **LATE**.
- **B5:** Kiosk overlap: the session starting nearest to now, logged.
- **B6:** Weekly schedules are in V1; teachers can still start an extra session.
- **B7:** Figma frames first for My QR, Scanner and Kiosk scanner.
- **B8:** Roster **Mark all present** stays as the fallback ([[ADR-011 Roster mark all present]]).
