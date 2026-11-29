// GET /dashboard/v2: today at a glance for the admin (all classes) or a teacher (their classes).
import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { myGroupIds } from "../../lib/access.js";
import { ONLINE_MS } from "../../lib/deviceKey.js";
import { dbDate, hhmmIn, todayIn } from "../../lib/localTime.js";
import { prisma } from "../../lib/prisma.js";
import { countStatuses, rate } from "../../lib/rate.js";
import { ensureToday } from "../../lib/sessions.js";
import { ref, sessionViews } from "../../lib/sessionView.js";
import { loadTiming } from "../../lib/timingLayers.js";
import { monthRates, rulesOf } from "../classes/service.js";

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth, requireRole("ADMIN", "MANAGER"));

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
    include: { user: true, session: { include: { group: true } } },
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

  res.json({
    summary: { ...counts, notYet: Math.max(0, expected - marks.length), expected, rate: rate(counts) },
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
