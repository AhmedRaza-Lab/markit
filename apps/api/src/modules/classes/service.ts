// What a class looks like to the web (ClassGroup): teachers, student count, today's session,
// this month's rate and anything that needs attention.
import type { Group } from "@prisma/client";
import { dbDate, monthStartOf, todayIn } from "../../lib/localTime.js";
import { prisma } from "../../lib/prisma.js";
import { countStatuses, rate } from "../../lib/rate.js";
import { ref } from "../../lib/sessionView.js";
import { loadTiming } from "../../lib/timingLayers.js";

export type ClassRules = { kiosk: boolean; reasonRequired: boolean; markAll: boolean; minPct: number };
export const DEFAULT_RULES: ClassRules = { kiosk: true, reasonRequired: true, markAll: true, minPct: 75 };
export const rulesOf = (g: { rules: unknown }): ClassRules => ({ ...DEFAULT_RULES, ...((g.rules as Partial<ClassRules> | null) ?? {}) });

// classId -> this month's attendance rate (ended sessions only)
export async function monthRates(groupIds: number[], today: string) {
  const sessions = await prisma.session.findMany({
    where: { groupId: { in: groupIds }, status: "ENDED", date: { gte: dbDate(monthStartOf(today)) } },
    select: { groupId: true, attendances: { select: { status: true } } },
  });
  const rows = new Map<number, { status: string }[]>();
  for (const s of sessions) rows.set(s.groupId, [...(rows.get(s.groupId) ?? []), ...s.attendances]);
  return new Map(groupIds.map((g) => [g, rate(countStatuses(rows.get(g) ?? []))]));
}

export async function classViews(orgId: number, groups: Group[]) {
  if (groups.length === 0) return [];
  const t = await loadTiming(orgId);
  const today = todayIn(t.tz);
  const groupIds = groups.map((g) => g.id);
  const [enrollments, departments, sessions, rates] = await Promise.all([
    prisma.enrollment.findMany({ where: { groupId: { in: groupIds }, active: true, user: { active: true } }, include: { user: true } }),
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
