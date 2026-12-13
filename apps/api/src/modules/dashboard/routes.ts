// GET /dashboard/v2: today at a glance for the admin (all classes) or a teacher (their classes).
// GET /dashboard/trend: the daily attendance rate for the last 7 or 30 days (dashboard chart).
import { Prisma, type AttendanceStatus } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { myGroupIds } from "../../lib/access.js";
import { ONLINE_MS } from "../../lib/deviceKey.js";
import { addDays, dateStr, dbDate, hhmmIn, todayIn } from "../../lib/localTime.js";
import { prisma } from "../../lib/prisma.js";
import { countStatuses, rate, type StatusCount } from "../../lib/rate.js";
import { ensureToday } from "../../lib/sessions.js";
import { activeMember, personSelect, ref, sessionViews } from "../../lib/sessionView.js";
import { loadTiming } from "../../lib/timingLayers.js";
import { monthRates, rulesOf } from "../classes/service.js";

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth, requireRole("ADMIN", "MANAGER"));

type RosterLine = {
  key: string;
  student: ReturnType<typeof ref>;
  className: string;
  sessionId: number;
  status: "PRESENT" | "LATE" | "ABSENT" | "LEAVE" | "NOT_YET";
  checkInAt?: string;
  lateByMin?: number;
};
type Attention = { kind: "NOT_STARTED" | "LOW_RATE" | "LEFT_OPEN"; text: string; classId: number; sessionId?: number };

dashboardRouter.get("/v2", async (req, res) => {
  const user = req.user!;
  const mine = await myGroupIds(user);
  await ensureToday(user.orgId, mine);
  const t = await loadTiming(user.orgId);
  const today = todayIn(t.tz);
  const [sessions, groups, stillOpen] = await Promise.all([
    prisma.session.findMany({ where: { groupId: { in: mine }, date: dbDate(today), status: { not: "CANCELLED" } }, orderBy: { startsAt: "asc" } }),
    prisma.group.findMany({ where: { id: { in: mine }, archivedAt: null }, orderBy: { name: "asc" } }),
    // sessions left open on earlier days still need to be ended
    prisma.session.findMany({ where: { groupId: { in: mine }, status: "LIVE", date: { lt: dbDate(today) } } }),
  ]);
  const views = await sessionViews(user.orgId, sessions, t);
  const marks = await prisma.attendance.findMany({
    where: { sessionId: { in: sessions.map((s) => s.id) } },
    // only what the page shows (never the whole user row with its password hash)
    include: { user: { select: personSelect }, session: { select: { group: { select: { name: true } } } } },
  });

  const attention: Attention[] = [];
  const name = (groupId: number) => groups.find((g) => g.id === groupId)?.name ?? "A class";
  for (const s of [...stillOpen, ...sessions]) {
    if (s.status === "SCHEDULED" && Date.now() - s.startsAt.getTime() > 10 * 60000) {
      attention.push({ kind: "NOT_STARTED", text: `${name(s.groupId)} has not started (was due ${hhmmIn(s.startsAt, t.tz)})`, classId: s.groupId, sessionId: s.id });
    }
    if (s.status === "LIVE" && Date.now() > s.endsAt.getTime()) {
      attention.push({ kind: "LEFT_OPEN", text: `${name(s.groupId)} is still open after its end time (${hhmmIn(s.endsAt, t.tz)})`, classId: s.groupId, sessionId: s.id });
    }
  }
  const rates = await monthRates(groups.map((g) => g.id), today);
  for (const g of groups) {
    const r = rates.get(g.id) ?? null;
    if (r !== null && r < rulesOf(g).minPct) attention.push({ kind: "LOW_RATE", text: `${g.name}: ${r}% this month`, classId: g.id });
  }

  const counts = countStatuses(marks);
  const expected = views.filter((s) => s.status !== "SCHEDULED").reduce((sum, s) => sum + s.counts.expected, 0);
  const devices = user.role === "ADMIN" ? await prisma.device.findMany({ where: { orgId: user.orgId, revokedAt: null } }) : [];
  const online = devices.filter((d) => d.lastSeenAt && Date.now() - d.lastSeenAt.getTime() < ONLINE_MS).length;

  // Today's roster: one line per (session, person) for the sessions that have started.
  // Marked people come from `marks`; students of a LIVE session without a mark yet are "NOT_YET".
  const live = sessions.filter((s) => s.status === "LIVE");
  const waiting = live.length
    ? await prisma.enrollment.findMany({ where: { groupId: { in: live.map((s) => s.groupId) }, ...activeMember }, include: { user: { select: personSelect } } })
    : [];
  const markedKey = new Set(marks.map((m) => `${m.sessionId}:${m.userId}`));
  const roster: RosterLine[] = marks
    .map((m) => ({
      key: `${m.sessionId}:${m.userId}`,
      student: ref(m.user),
      className: m.session.group.name,
      sessionId: m.sessionId,
      status: m.status,
      checkInAt: m.checkedInAt?.toISOString(),
      lateByMin: m.status === "LATE" ? (m.lateByMin ?? 0) : undefined,
    }));
  for (const s of live) {
    for (const e of waiting.filter((x) => x.groupId === s.groupId && !markedKey.has(`${s.id}:${x.userId}`))) {
      roster.push({ key: `${s.id}:${e.userId}`, student: ref(e.user), className: name(s.groupId), sessionId: s.id, status: "NOT_YET" });
    }
  }
  // late first (needs a look), then absent, present by arrival time, not yet, leave
  const ORDER = { LATE: 0, ABSENT: 1, PRESENT: 2, NOT_YET: 3, LEAVE: 4 };
  roster.sort((a, b) => ORDER[a.status] - ORDER[b.status] || (a.checkInAt ?? "").localeCompare(b.checkInAt ?? "") || a.student.name.localeCompare(b.student.name));

  res.json({
    summary: { ...counts, notYet: Math.max(0, expected - marks.length), expected, rate: rate(counts) },
    roster: roster.slice(0, 500),
    activeSessions: views.filter((s) => s.status === "LIVE"),
    attention,
    lateToday: marks
      .filter((m) => m.status === "LATE")
      .sort((a, b) => (b.lateByMin ?? 0) - (a.lateByMin ?? 0))
      .slice(0, 10)
      .map((m) => ({ student: ref(m.user), className: m.session.group.name, checkInAt: (m.checkedInAt ?? m.updatedAt).toISOString(), lateByMin: m.lateByMin ?? 0 })),
    absentToday: marks.filter((m) => m.status === "ABSENT").slice(0, 10).map((m) => ({ student: ref(m.user), className: m.session.group.name })),
    devices: { online, offline: devices.length - online, total: devices.length },
    timeline: views,
  });
});

// GET /dashboard/trend?days=7|30: the attendance rate of each day (ADR-010 rule), oldest first, today last.
// Counts every marked row of the day's sessions (not cancelled), so today's bar moves while classes run.
// A day with no marks has rate null (no class, weekend).
const trendQuery = z.object({ days: z.enum(["7", "30"]).default("7") });

dashboardRouter.get("/trend", async (req, res) => {
  const days = Number(trendQuery.parse(req.query).days);
  const user = req.user!;
  const mine = await myGroupIds(user);
  const t = await loadTiming(user.orgId);
  const today = todayIn(t.tz);
  const from = addDays(today, -(days - 1));
  const lines = mine.length
    ? await prisma.$queryRaw<{ d: Date; status: AttendanceStatus; n: bigint }[]>(Prisma.sql`
        SELECT s.date AS d, a.status, COUNT(*) AS n
        FROM Attendance a JOIN Session s ON s.id = a.sessionId
        WHERE s.groupId IN (${Prisma.join(mine)}) AND s.status <> 'CANCELLED'
          AND s.date >= ${dbDate(from)} AND s.date <= ${dbDate(today)}
        GROUP BY s.date, a.status`)
    : [];
  const KEY = { PRESENT: "present", LATE: "late", ABSENT: "absent", LEAVE: "leave" } as const;
  const byDay = new Map<string, StatusCount>();
  for (const l of lines) {
    const day = dateStr(new Date(l.d));
    const c = byDay.get(day) ?? { present: 0, late: 0, absent: 0, leave: 0 };
    c[KEY[l.status]] += Number(l.n);
    byDay.set(day, c);
  }
  const points = Array.from({ length: days }, (_, i) => {
    const date = addDays(from, i);
    const c = byDay.get(date);
    return { date, rate: c ? rate(c) : null };
  });
  const rated = points.flatMap((p) => (p.rate === null ? [] : [p.rate]));
  res.json({ today, target: 75, average: rated.length ? Math.round(rated.reduce((a, b) => a + b, 0) / rated.length) : null, points });
});
