// Numbers for the dashboard "today" cards. ADMIN = whole organization, MANAGER = own classes, MEMBER = own status.
import type { Role } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { dayRange, groupWhere } from "../../lib/stats.js";
import { getUserMonth } from "../me/service.js";

type Caller = { id: number; orgId: number; role: Role };

export async function today(caller: Caller) {
  const { start, end } = dayRange();

  if (caller.role === "MEMBER") {
    const rows = await prisma.attendance.findMany({
      where: { userId: caller.id, session: { startsAt: { gte: start, lt: end } } },
      include: { session: { select: { group: { select: { name: true } } } } },
      orderBy: { id: "asc" },
    });
    return {
      role: "MEMBER" as const,
      today: rows.map((r) => ({ className: r.session.group.name, status: r.status, checkedInAt: r.checkedInAt })),
      month: (await getUserMonth(caller.id)).summary,
    };
  }

  const where = { startsAt: { gte: start, lt: end }, group: groupWhere(caller) };
  const rows = await prisma.attendance.findMany({
    where: { session: where },
    include: { user: { select: { name: true, code: true } }, session: { select: { group: { select: { name: true } } } } },
  });

  const count = (s: string) => rows.filter((r) => r.status === s).length;
  const present = count("PRESENT");
  const late = count("LATE");
  const absent = count("ABSENT");
  const counted = present + late + absent;

  const latest = rows
    .filter((r) => r.checkedInAt)
    .sort((a, b) => b.checkedInAt!.getTime() - a.checkedInAt!.getTime())
    .slice(0, 20)
    .map((r) => ({
      id: r.id,
      name: r.user.name,
      code: r.user.code,
      className: r.session.group.name,
      status: r.status,
      method: r.method,
      checkedInAt: r.checkedInAt,
    }));

  const live = await prisma.session.findMany({
    where: { status: "LIVE", group: groupWhere(caller) },
    select: {
      id: true,
      classCode: true,
      isGate: true,
      startsAt: true,
      group: { select: { name: true } },
      _count: { select: { attendances: { where: { status: { in: ["PRESENT", "LATE"] } } } } },
    },
    orderBy: { startsAt: "desc" },
  });

  return {
    role: caller.role,
    counts: { present, late, absent, leave: count("LEAVE") },
    rate: counted === 0 ? null : Math.round(((present + late) / counted) * 100), // % of marked people who came
    latest,
    live: live.map((s) => ({ id: s.id, className: s.group.name, classCode: s.classCode, isGate: s.isGate, startsAt: s.startsAt, checkedIn: s._count.attendances })),
  };
}
