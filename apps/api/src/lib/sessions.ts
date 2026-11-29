// Sessions are created ON DEMAND from the weekly schedule: the first time today's list is needed, every class with
// a slot today gets a SCHEDULED session. Running it twice is safe (unique class + slot + date).
import { dbDate, isoAt, todayIn, weekdayOf } from "./localTime.js";
import { prisma } from "./prisma.js";
import { WEEKDAYS } from "./timing.js";
import { loadTiming } from "./timingLayers.js";

export async function ensureToday(orgId: number, groupIds?: number[]) {
  const t = await loadTiming(orgId);
  const today = todayIn(t.tz);
  const day = dbDate(today);
  const slots = await prisma.scheduleSlot.findMany({
    where: {
      orgId,
      weekday: weekdayOf(today),
      group: { archivedAt: null },
      ...(groupIds ? { groupId: { in: groupIds } } : {}),
      AND: [{ OR: [{ validFrom: null }, { validFrom: { lte: day } }] }, { OR: [{ validTo: null }, { validTo: { gte: day } }] }],
    },
  });
  if (slots.length === 0) return;
  const existing = await prisma.session.findMany({ where: { orgId, date: day }, select: { groupId: true, scheduleSlotId: true, startsAt: true } });

  const data = [];
  for (const s of slots) {
    if (!t.effective(s.groupId).workingDays.value.includes(WEEKDAYS[s.weekday - 1])) continue;
    const startsAt = isoAt(today, s.startTime, t.tz);
    // already there, either for this slot or at the same time (the schedule was edited after the session ran)
    if (existing.some((x) => x.groupId === s.groupId && (x.scheduleSlotId === s.id || x.startsAt.getTime() === startsAt.getTime()))) continue;
    data.push({ orgId, groupId: s.groupId, scheduleSlotId: s.id, date: day, startsAt, endsAt: isoAt(today, s.endTime, t.tz) });
  }
  if (data.length) await prisma.session.createMany({ data, skipDuplicates: true });
}
