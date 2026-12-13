// Sessions are created ON DEMAND from the weekly schedule: the first time today's list is needed, every class with
// a slot today gets a SCHEDULED session. Running it twice is safe (unique class + slot + date).
import { endForgotten } from "./autoEnd.js";
import { dbDate, isoAt, todayIn, weekdayOf } from "./localTime.js";
import { prisma } from "./prisma.js";
import { WEEKDAYS } from "./timing.js";
import { loadTiming, type Timings } from "./timingLayers.js";

export async function ensureToday(orgId: number, groupIds?: number[]) {
  await endForgotten(orgId); // today's lists never show a forgotten session as still live
  const t = await loadTiming(orgId);
  await ensureDay(orgId, todayIn(t.tz), groupIds, t);
}

// Same for any one day. The kiosk uses it for tomorrow just before midnight, when a class right after
// midnight already opens for scanning (see ADR-020).
export async function ensureDay(orgId: number, today: string, groupIds?: number[], timings?: Timings) {
  const t = timings ?? (await loadTiming(orgId));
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
