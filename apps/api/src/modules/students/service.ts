// What a student looks like on the Students page: classes, this month's rate, last check-in, card and custom timing.
// Also: one student's records, used by their report drawer and by their own history.
import type { User } from "@prisma/client";
import { dateStr, dbDate, monthStartOf, todayIn } from "../../lib/localTime.js";
import { prisma } from "../../lib/prisma.js";
import { countStatuses, rate } from "../../lib/rate.js";
import { recordViews } from "../../lib/sessionView.js";
import { fieldsOf } from "../../lib/timingLayers.js";

export async function studentViews(orgId: number, users: User[]) {
  const org = await prisma.organization.findUniqueOrThrow({ where: { id: orgId } });
  const userIds = users.map((u) => u.id);
  const [enrollments, marks, credentials, policies] = await Promise.all([
    prisma.enrollment.findMany({ where: { userId: { in: userIds }, role: "MEMBER", active: true, group: { archivedAt: null } }, include: { group: true } }),
    prisma.attendance.findMany({
      where: { userId: { in: userIds }, session: { status: { not: "CANCELLED" }, date: { gte: dbDate(monthStartOf(todayIn(org.timezone))) } } },
      select: { userId: true, status: true, checkedInAt: true, session: { select: { status: true } } },
    }),
    prisma.credential.findMany({ where: { userId: { in: userIds }, revokedAt: null } }),
    prisma.timingPolicy.findMany({ where: { orgId, scopeType: "PERSON", scopeId: { in: userIds } } }),
  ]);
  const group = <T extends { userId: number }>(rows: T[]) => {
    const map = new Map<number, T[]>();
    for (const r of rows) {
      const list = map.get(r.userId);
      if (list) list.push(r);
      else map.set(r.userId, [r]);
    }
    return map;
  };
  const classesBy = group(enrollments);
  const marksBy = group(marks);
  const cardBy = new Map(credentials.map((c) => [c.userId, c]));
  const policiesBy = group(policies.map((p) => ({ ...p, userId: p.scopeId })));

  return users.map((u) => {
    const mine = marksBy.get(u.id) ?? [];
    const last = mine.flatMap((m) => (m.checkedInAt ? [m.checkedInAt.toISOString()] : [])).sort().pop();
    const card = cardBy.get(u.id);
    const own = policiesBy.get(u.id) ?? [];
    const allClasses = own.find((p) => p.groupId === 0);
    return {
      id: u.id,
      name: u.name,
      code: u.code ?? undefined,
      email: u.email ?? undefined,
      active: u.active,
      classes: (classesBy.get(u.id) ?? []).map((e) => ({ id: e.groupId, name: e.group.name })),
      rate: rate(countStatuses(mine.filter((m) => m.session.status === "ENDED"))),
      lastCheckInAt: last,
      card: card ? { version: card.version, issuedAt: card.issuedAt.toISOString(), revoked: false } : null,
      hasCustomTiming: own.some((p) => Object.keys(fieldsOf(p)).length > 0),
      custom: allClasses ? fieldsOf(allClasses) : undefined, // their own timing in every class
    };
  });
}
export const studentView = async (orgId: number, user: User) => (await studentViews(orgId, [user]))[0];

// MyRecord[]: record + class name + date, newest first. `groupIds` limits a teacher to their own classes.
export async function recordsOfStudent(orgId: number, userId: number, from?: string, to?: string, groupIds?: number[]) {
  const org = await prisma.organization.findUniqueOrThrow({ where: { id: orgId } });
  const today = todayIn(org.timezone);
  const rows = await prisma.attendance.findMany({
    where: {
      userId,
      session: {
        orgId,
        status: { not: "CANCELLED" },
        date: { gte: dbDate(from ?? monthStartOf(today)), lte: dbDate(to ?? today) },
        groupId: groupIds ? { in: groupIds } : undefined,
      },
    },
    include: { session: { include: { group: true } } },
    orderBy: { session: { startsAt: "desc" } },
    take: 500,
  });
  const views = await recordViews(orgId, rows.map((r) => ({ sessionId: r.sessionId, userId })));
  return views.map((v, i) => ({ ...v, className: rows[i].session.group.name, date: dateStr(rows[i].session.date) }));
}
