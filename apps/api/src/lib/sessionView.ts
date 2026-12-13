// Turns database rows into the shapes the web expects (api/contracts.ts): `Session` and `AttendanceRecord`.
// Everything is loaded in a few queries for the whole list, not one query per row.
import type { Attendance, Correction, ScanEvent, Session } from "@prisma/client";
import { dateStr, dbDate, isoAt } from "./localTime.js";
import { prisma } from "./prisma.js";
import { statusLabel } from "./rate.js";
import { loadTiming, type Timings } from "./timingLayers.js";

export const personSelect = { id: true, name: true, code: true } as const;
export const ref = (u: { id: number; name: string; code?: string | null }) => ({ id: u.id, name: u.name, code: u.code ?? undefined });
// The students who count in a class right now
export const activeMember = { role: "MEMBER" as const, active: true, user: { active: true } };

export async function sessionViews(orgId: number, sessions: Session[], timings?: Timings) {
  if (sessions.length === 0) return [];
  const t = timings ?? (await loadTiming(orgId));
  const sessionIds = sessions.map((s) => s.id);
  const [groups, marks, starters, slots] = await Promise.all([
    prisma.group.findMany({
      where: { id: { in: [...new Set(sessions.map((s) => s.groupId))] } },
      include: { enrollments: { where: { active: true, user: { active: true } }, include: { user: { select: personSelect } } } },
    }),
    prisma.attendance.findMany({ where: { sessionId: { in: sessionIds } }, select: { sessionId: true, userId: true, status: true } }),
    prisma.user.findMany({ where: { id: { in: sessions.flatMap((s) => (s.startedById ? [s.startedById] : [])) } }, select: personSelect }),
    prisma.scheduleSlot.findMany({ where: { id: { in: sessions.flatMap((s) => (s.scheduleSlotId ? [s.scheduleSlotId] : [])) } } }),
  ]);
  // index everything once (Maps), instead of searching the lists again for every session
  const marksBySession = new Map<number, typeof marks>();
  for (const m of marks) {
    const list = marksBySession.get(m.sessionId);
    if (list) list.push(m);
    else marksBySession.set(m.sessionId, [m]);
  }
  const groupById = new Map(groups.map((g) => [g.id, g]));
  const starterById = new Map(starters.map((u) => [u.id, u]));
  const slotById = new Map(slots.map((x) => [x.id, x]));

  return sessions.map((s) => {
    const group = groupById.get(s.groupId)!;
    const members = new Set(group.enrollments.filter((e) => e.role === "MEMBER").map((e) => e.userId));
    const rows = marksBySession.get(s.id) ?? [];
    const n = (st: string) => rows.filter((r) => r.status === st).length;
    // an ended session shows who was in it then; a running one shows who is expected now
    // ("Mark anyway" visitors count too, so "checked in" can never be more than "expected")
    const ended = s.status === "ENDED";
    const visitors = rows.filter((r) => !members.has(r.userId)).length;
    const counts = {
      expected: ended ? rows.length : members.size + visitors,
      present: n("PRESENT"), late: n("LATE"), absent: n("ABSENT"), leave: n("LEAVE"),
      notYet: ended ? 0 : Math.max(0, members.size - rows.filter((r) => members.has(r.userId)).length),
    };
    const starter = s.startedById ? starterById.get(s.startedById) : undefined;
    return {
      id: s.id,
      groupId: s.groupId,
      groupName: group.name,
      scheduleSlotId: s.scheduleSlotId ?? undefined,
      date: dateStr(s.date),
      startsAt: s.startsAt.toISOString(),
      endsAt: s.endsAt.toISOString(),
      status: s.status,
      startedBy: starter ? ref(starter) : undefined,
      isGate: s.isGate,
      room: (s.scheduleSlotId ? slotById.get(s.scheduleSlotId)?.room : undefined) ?? group.room ?? undefined,
      teachers: group.enrollments.filter((e) => e.role === "MANAGER").map((e) => ref(e.user)),
      timing: t.effective(s.groupId, s),
      counts,
      cancelReason: s.cancelReason ?? undefined,
    };
  });
}
export const sessionView = async (orgId: number, session: Session) => (await sessionViews(orgId, [session]))[0];

type Row = Attendance & { corrections: Correction[] };
type Tone = "ok" | "warn" | "bad" | "info";

// One record per (session, person). `pairs` may include people who are not marked yet.
export async function recordViews(orgId: number, pairs: { sessionId: number; userId: number }[], timings?: Timings) {
  if (pairs.length === 0) return [];
  const t = timings ?? (await loadTiming(orgId));
  const sessionIds = [...new Set(pairs.map((p) => p.sessionId))];
  const userIds = [...new Set(pairs.map((p) => p.userId))];
  const where = { sessionId: { in: sessionIds }, userId: { in: userIds } };
  const [sessions, rows, events, leaves, devices] = await Promise.all([
    prisma.session.findMany({ where: { id: { in: sessionIds }, orgId } }),
    prisma.attendance.findMany({ where, include: { corrections: { orderBy: { id: "asc" } } } }),
    prisma.scanEvent.findMany({ where: { orgId, ...where }, orderBy: { id: "asc" } }),
    prisma.leaveRequest.findMany({ where: { userId: { in: userIds }, status: "APPROVED" } }),
    prisma.device.findMany({ where: { orgId }, select: { id: true, name: true } }),
  ]);
  const staffIds = rows.flatMap((r) => [r.markedById ?? 0, ...r.corrections.map((c) => c.byId)]);
  const people = await prisma.user.findMany({ where: { orgId, id: { in: [...userIds, ...staffIds] } }, select: personSelect });

  const person = new Map(people.map((p) => [p.id, p]));
  const sessionById = new Map(sessions.map((s) => [s.id, s]));
  const key = (a: number, b: number) => `${a}:${b}`;
  const rowByKey = new Map<string, Row>(rows.map((r) => [key(r.sessionId, r.userId), r]));
  const eventsByKey = new Map<string, ScanEvent[]>();
  for (const e of events) {
    const k = key(e.sessionId!, e.userId!);
    const list = eventsByKey.get(k);
    if (list) list.push(e);
    else eventsByKey.set(k, [e]);
  }
  const deviceById = new Map(devices.map((d) => [d.id, d]));
  const leavesBy = new Map<number, typeof leaves>();
  for (const l of leaves) leavesBy.set(l.userId, [...(leavesBy.get(l.userId) ?? []), l]);

  return pairs.map(({ sessionId, userId }) => {
    const s = sessionById.get(sessionId)!;
    const r = rowByKey.get(key(sessionId, userId));
    const timing = t.effective(s.groupId, s, userId);
    const date = dateStr(s.date);
    const leave = leavesBy.get(userId)?.find((l) => l.fromDate <= dbDate(date) && l.toDate >= dbDate(date));
    const device = r?.markedByDeviceId ? deviceById.get(r.markedByDeviceId) : undefined;
    const marker = r?.markedById ? person.get(r.markedById) : undefined;
    const markedBy = !r ? undefined
      : device ? { name: device.name, kind: "DEVICE" as const }
      : marker ? { name: marker.name, kind: "USER" as const }
      : r.source === "LEAVE" ? { name: "Approved leave", kind: "SYSTEM" as const }
      : r.source === "AUTO_ABSENT" ? { name: "MarkIt", kind: "SYSTEM" as const }
      : undefined;
    const attended = r?.status === "PRESENT" || r?.status === "LATE";

    return {
      id: r?.id ?? -userId,
      sessionId,
      student: ref(person.get(userId)!),
      status: r?.status ?? null,
      checkInAt: r?.checkedInAt?.toISOString(),
      lateByMin: r && (r.status === "LATE" || (r.status === "ABSENT" && r.checkedInAt)) ? (r.lateByMin ?? undefined) : undefined,
      expectedStart: isoAt(date, timing.startTime.value, t.tz).toISOString(),
      expectedEnd: isoAt(date, timing.endTime.value, t.tz).toISOString(),
      expectedMinutes: timing.expectedMinutes,
      workedMinutes: null,
      markedBy,
      method: r?.source,
      corrections: (r?.corrections ?? []).map((c) => ({
        at: c.createdAt.toISOString(),
        by: { id: c.byId, name: person.get(c.byId)?.name ?? "Staff" },
        from: c.fromStatus,
        to: c.toStatus,
        fromTime: c.fromTime?.toISOString(),
        toTime: c.toTime?.toISOString(),
        reason: c.reason,
      })),
      events: history(s, r, eventsByKey.get(key(sessionId, userId)) ?? [], person),
      leaveId: leave?.id,
      locked: !!leave && !attended, // approved leave; someone who really came can still be corrected
    };
  });
}

// The record's history as readable lines: scans, the automatic mark and manual changes.
function history(s: Session, r: Row | undefined, scans: ScanEvent[], person: Map<number, { name: string }>) {
  const out: { at: string; text: string; tone: Tone }[] = [];
  const add = (at: Date, text: string, tone: Tone) => out.push({ at: at.toISOString(), text, tone });
  for (const e of scans) {
    const res = e.response as { status?: string; message?: string } | null;
    if (e.result === "ACCEPTED") {
      const text = res?.status === "PRESENT" ? "on time" : res?.status === "LATE" ? `late by ${e.lateByMin} min` : "after the cutoff";
      add(e.scannedAt, `Scanned ${text}`, res?.status === "PRESENT" ? "ok" : "warn");
    } else add(e.scannedAt, `Scan not accepted: ${res?.message ?? e.result}`, "warn");
    if (e.undoneAt) add(e.undoneAt, "Check-in undone at the kiosk", "info");
  }
  if (r?.source === "AUTO_ABSENT") add(s.endedAt ?? s.endsAt, "Marked Absent when the session ended", "bad");
  if (r?.source === "LEAVE") add(r.updatedAt, "Approved leave covers this day", "info");
  for (const c of r?.corrections ?? []) add(c.createdAt, `${person.get(c.byId)?.name ?? "Staff"} changed ${statusLabel(c.fromStatus)} → ${statusLabel(c.toStatus)}`, "info");
  return out.sort((a, b) => a.at.localeCompare(b.at));
}
