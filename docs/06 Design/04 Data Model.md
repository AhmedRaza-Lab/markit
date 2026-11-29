# 6. Data model for the design

> **Update 2026-11-29:** the target schema is now **[[Revised Flow Plan]] §6** (written up in [[Data Model]]). The list below is from the older plan. **D3, D8, D16, D17 and D18 are covered by the new plan:** D3 (kiosk undo) → `POST /checkins/kiosk/undo`; D8 (`GET /me/qr`) → My QR; D16 (kiosk accepts the personal QR) → `POST /scans`; D17 (`GET /members/qr?ids=`) → credentials API; D18 (AuditLog) → the `AuditLog` table. D19 (remove `L` from class codes) is **no longer needed**: the class code is removed. Tables like Group, Membership and `User.qrToken` are replaced as described there.

Part of [[00 Design Spec]]. The source of truth for the current model is [[Data Model]] and `apps/api/prisma/schema.prisma`. This page only says **what each screen reads**, and **what is missing** for the V1 design. Nothing here has been built. Every row marked *needs API change* becomes its own small Roadmap step when the owner says go.

## Current tables (already built)
| Table | Fields the screens use |
|---|---|
| Organization | name, type (labels), dayStart, lateAfterMinutes, workingDays, onboardedAt |
| User | name, email, code, role, active, qrToken, custom timing (dayStart?, lateAfterMinutes?, workingDays?) |
| Group | name, department (the grouping for departments, A5) |
| Membership | userId, groupId, isManager (teacher of the class) |
| Session | groupId, startedById, startsAt, endsAt, classCode, status, isGate |
| Attendance | sessionId, userId, status (PRESENT / LATE / ABSENT / LEAVE), method (QR / CODE / KIOSK / MANUAL), checkedInAt |
| LeaveRequest | userId, type, fromDate, toDate, reason, status, reviewedById |

## Changes needed by the V1 design
| # | Change | For screen | Kind | Size |
|---|---|---|---|---|
| D1 | `POST /sessions/:id/manual-bulk { changes: [{userId, status}] }` (one transaction; skips locked Leave rows; returns the new counts) ([[ADR-011 Roster mark all present]]) | S6 roster Save, S14 | API | S |
| D2 | ~~Undo endpoint for the roster~~: dropped. The roster is a draft with Discard before Save (ADR-011) | — | — | — |
| D3 | `POST /checkins/kiosk/undo { attendanceId, undoToken }` with the kiosk key; ≤ 10 s, method `KIOSK`, same kiosk and session; writes `AuditLog` ([[ADR-014 Kiosk undo and audit log]]) | S8 "Not you? Undo" | API + new table | M |
| D18 | New table **AuditLog**: id, orgId, actorType (USER / KIOSK), actorUserId?, action (e.g. `KIOSK_UNDO`), attendanceId, targetUserId, before (JSON), after (JSON), createdAt | S8 (later S6, S14) | Schema | S |
| D19 | Remove `L` from `CODE_CHARS` in `modules/sessions/service.ts` ([[ADR-012 Class code and class label]]) | S6, S7 | 1-line code | S |
| D4 | `GET /dashboard/today` adds: `week[]` (rate per day, Mon–Sat), `byGroup[]` (rate per class), `yesterday` counts, the absent list in the today table (paged) | S4 | API | M |
| D5 | `GET /members` adds `attendanceRate` (this month), the `status` filter (active / inactive), `sort` | S9 | API | M |
| D6 | `POST /members/bulk { ids[], action: "deactivate" \| "activate" \| "addToGroup", groupId? }` (never self) | S9 bulk bar | API | S |
| D7 | `GET /groups` adds `memberCount`, `managers[]` (names), `hasSessions` | S13 | API | S |
| D8 | `GET /me/qr` (own personal QR SVG) | S5, S12, S20 | API | S |
| D9 | `LeaveRequest.createdAt DateTime @default(now())` | S17 "2h ago", sort | Schema | S |
| D10 | `LeaveRequest.reviewNote String?` + an optional `note` in the reject/approve body | S17, S18 | Schema + API | S |
| D11 | `POST /leaves/:id/cancel` (own, while PENDING) | S18 | API | S |
| D12 | Overlap check in `POST /leaves` → 409 | S18 | API | S |
| D13 | `GET /leaves/on-leave-today` | S17 right column | API | S |
| D14 | Member counts per role for the org card and the Members subtitle (`counts` already exists in `/members`, so this is reused in the sidebar via `/auth/me` or `/orgs/current`) | Sidebar, S9 | API | S |
| D16 | `POST /checkins/kiosk` also accepts the personal `qrToken` (today it only takes `code`, so a USB scanner reading the ID-card QR would fail) | S8, S12 | API | S |
| D17 | `GET /members/qr?ids=` (many QR cards in one call) | S9 bulk "Print QR cards", S12 sheet | API | S |
| D15 | `MANUAL` method set when a teacher overrides a scan (already true through `/manual`; keep it for D1) | S6 | Rule | — |

**Total: about 16 small and 3 medium items.** One new table (`AuditLog`, ADR-014). Two new columns go on `LeaveRequest`.

## Shown in Figma but not V1 (no field added)
| Figma shows | Frame | Decision |
|---|---|---|
| Subject, room ("Data Structures · Room 204") | 07, 12, 18 | Not stored (A6) |
| Parent / guardian phone | 14, 27 | Not V1 (no SMS) |
| Logo upload, city, approx. members, day ends | 01, 10 | Not V1 |
| "Valid till" on the ID card | 14 | Not V1 |
| Leave balances, leave policy, medical certificate (`fileUrl` exists but unused) | 15, 23 | Not V1 |
| Check-out, working hours | 16, 17, 24 | V2 |
| Notifications matrix, SMS credits | 16 | V2 |
| Holidays | 16 | V2 |
| Mark absent after, QR refresh setting | 16 | Not V1 (fixed: absent when the session ends; 30 s refresh) |

## Computed values (no storage)
- **Status at check-in:** `checkinStatus(time, startsAt, effectiveTiming(user, org))` in `apps/api/src/lib/timing.ts`.
- **Rate %:** (Present + Late) / (sessions on working days − Leave), whole numbers ([[ADR-010 Attendance percentage]], `lib/stats.ts`).
- **Short:** rate < 75.
- **Display labels:** from `Organization.type` (`apps/web/src/lib/labels.ts`).

Related: [[API Endpoints]], [[02 Screens]], [[05 Checklist]]
