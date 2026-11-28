// "My attendance": one person's days in a month, with the month percentage.
import { prisma } from "../../lib/prisma.js";
import { dateKey, dayStatus, monthRange, summarize } from "../../lib/stats.js";

export async function getUserMonth(userId: number, monthText?: string) {
  const { month, start, end } = monthRange(monthText);
  const rows = await prisma.attendance.findMany({
    where: { userId, session: { startsAt: { gte: start, lt: end } } },
    include: { session: { select: { startsAt: true, group: { select: { name: true } } } } },
    orderBy: { session: { startsAt: "asc" } },
  });

  // Group the rows by day (a day can have several sessions)
  const byDay = new Map<string, typeof rows>();
  for (const r of rows) {
    const key = dateKey(r.session.startsAt);
    byDay.set(key, [...(byDay.get(key) ?? []), r]);
  }

  const days = [...byDay.entries()]
    .map(([date, items]) => ({
      date,
      status: dayStatus(items.map((i) => i.status))!,
      items: items.map((i) => ({ className: i.session.group.name, status: i.status, checkedInAt: i.checkedInAt })),
    }))
    .sort((a, b) => b.date.localeCompare(a.date)); // newest first

  return { month, days, summary: summarize(days.map((d) => d.status)) };
}
