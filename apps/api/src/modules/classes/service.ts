// What a class looks like to the web (ClassGroup): teachers, student count, today's session,
// this month's rate and anything that needs attention.
import { Prisma, type Group } from "@prisma/client";
import { dbDate, monthStartOf, todayIn } from "../../lib/localTime.js";
import { prisma } from "../../lib/prisma.js";
import { rate, type StatusCount } from "../../lib/rate.js";
import { personSelect, ref } from "../../lib/sessionView.js";
import { loadTiming } from "../../lib/timingLayers.js";

export type ClassRules = { kiosk: boolean; reasonRequired: boolean; markAll: boolean; minPct: number };
export const DEFAULT_RULES: ClassRules = { kiosk: true, reasonRequired: true, markAll: true, minPct: 75 };
export const rulesOf = (g: { rules: unknown }): ClassRules => ({ ...DEFAULT_RULES, ...((g.rules as Partial<ClassRules> | null) ?? {}) });

// classId -> this month's attendance rate (ended sessions only)
export async function monthRates(groupIds: number[], today: string) {
  if (groupIds.length === 0) return new Map<number, number | null>();
  // the database counts per (class, status), instead of sending every attendance row of the month
  const lines = await prisma.$queryRaw<{ groupId: number; status: string; n: bigint }[]>(Prisma.sql`
    SELECT s.groupId, a.status, COUNT(*) AS n
    FROM Session s JOIN Attendance a ON a.sessionId = s.id
    WHERE s.groupId IN (${Prisma.join(groupIds)}) AND s.status = 'ENDED' AND s.date >= ${dbDate(monthStartOf(today))}
    GROUP BY s.groupId, a.status`);
  const counts = new Map<number, StatusCount>();
  for (const l of lines) {
    const c = counts.get(l.groupId) ?? { present: 0, late: 0, absent: 0, leave: 0 };
    const key = l.status.toLowerCase() as keyof StatusCount;
    if (key in c) c[key] += Number(l.n);
    counts.set(l.groupId, c);
  }
  return new Map(groupIds.map((g) => [g, counts.has(g) ? rate(counts.get(g)!) : null]));
}

export async function classViews(orgId: number, groups: Group[]) {
  if (groups.length === 0) return [];
  const t = await loadTiming(orgId);
  const today = todayIn(t.tz);
  const groupIds = groups.map((g) => g.id);
  const [enrollments, departments, sessions, rates] = await Promise.all([
    prisma.enrollment.findMany({ where: { groupId: { in: groupIds }, active: true, user: { active: true } }, include: { user: { select: personSelect } } }),
    prisma.department.findMany({ where: { orgId } }),
    prisma.session.findMany({ where: { groupId: { in: groupIds }, date: dbDate(today) }, orderBy: { startsAt: "asc" } }),
    monthRates(groupIds, today),
  ]);

  return groups.map((g) => {
    const mine = enrollments.filter((e) => e.groupId === g.id);
    const todays = sessions.filter((s) => s.groupId === g.id);
    const next = todays.find((s) => s.status === "LIVE") ?? todays.find((s) => s.status === "SCHEDULED") ?? todays[todays.length - 1];
    const rules = rulesOf(g);
    const monthRate = rates.get(g.id) ?? null;
    const attention: string[] = [];
    if (monthRate !== null && monthRate < rules.minPct) attention.push(`Rate ${monthRate}% is below ${rules.minPct}%`);
    if (todays.some((s) => s.status === "SCHEDULED" && Date.now() - s.startsAt.getTime() > 10 * 60000)) attention.push("Not started 10 minutes after its start time");
    const timing = t.effective(g.id);
    return {
      id: g.id,
      name: g.name,
      code: g.code ?? undefined,
      departmentId: g.departmentId ?? undefined,
      departmentName: departments.find((d) => d.id === g.departmentId)?.name,
      parentId: g.parentId ?? undefined,
      room: g.room ?? undefined,
      teachers: mine.filter((e) => e.role === "MANAGER").map((e) => ref(e.user)),
      studentCount: mine.filter((e) => e.role === "MEMBER").length,
      archived: g.archivedAt !== null,
      today: next ? { sessionId: next.id, status: next.status, startsAt: next.startsAt.toISOString(), endsAt: next.endsAt.toISOString() } : { status: "NONE" as const },
      monthRate,
      timingShort: `${timing.startTime.value}–${timing.endTime.value} · late ${timing.lateCutoffMin.value}`,
      needsAttention: attention.length ? attention : undefined,
      rules,
    };
  });
}
export const classView = async (orgId: number, group: Group) => (await classViews(orgId, [group]))[0];
