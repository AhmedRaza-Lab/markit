// The weekly timetable of one class: read it, check for overlaps and save it.
import type { ScheduleSlot } from "@prisma/client";
import { z } from "zod";
import { AppError } from "../../lib/errors.js";
import { dateStr, dbDate, todayIn } from "../../lib/localTime.js";
import { prisma } from "../../lib/prisma.js";
import { toMin, WEEKDAYS } from "../../lib/timing.js";
import { date, hhmm } from "../../lib/validate.js";

export const scheduleSchema = z.object({
  slots: z
    .array(
      z.object({
        id: z.number().int().optional(),
        weekday: z.number().int().min(1).max(7),
        startTime: hhmm,
        endTime: hhmm,
        room: z.string().trim().max(60).optional(),
        validFrom: date.optional(),
        validTo: date.optional(),
      }),
    )
    .max(60),
  force: z.boolean().default(false),
});
type SlotInput = z.infer<typeof scheduleSchema>["slots"][number];

const view = (s: ScheduleSlot) => ({
  id: s.id,
  groupId: s.groupId,
  weekday: s.weekday,
  startTime: s.startTime,
  endTime: s.endTime,
  room: s.room ?? undefined,
  validFrom: s.validFrom ? dateStr(s.validFrom) : undefined,
  validTo: s.validTo ? dateStr(s.validTo) : undefined,
});

export async function listSlots(groupId: number) {
  const rows = await prisma.scheduleSlot.findMany({ where: { groupId }, orderBy: [{ weekday: "asc" }, { startTime: "asc" }] });
  return rows.map(view);
}

const overlaps = (a: { startTime: string; endTime: string }, b: { startTime: string; endTime: string }) =>
  toMin(a.startTime) < toMin(b.endTime) && toMin(b.startTime) < toMin(a.endTime);

// Overlaps inside this class, and with another class taught by one of the same teachers.
async function findConflicts(orgId: number, groupId: number, slots: SlotInput[]) {
  const out: string[] = [];
  const day = (n: number) => WEEKDAYS[n - 1];
  slots.forEach((a, i) =>
    slots.forEach((b, j) => {
      if (i < j && a.weekday === b.weekday && overlaps(a, b)) out.push(`${day(a.weekday)} ${a.startTime}–${a.endTime} overlaps ${b.startTime}–${b.endTime}`);
    }),
  );
  const teachers = await prisma.enrollment.findMany({ where: { groupId, role: "MANAGER", active: true }, select: { userId: true } });
  const others = await prisma.scheduleSlot.findMany({
    where: {
      orgId,
      groupId: { not: groupId },
      group: { archivedAt: null, enrollments: { some: { role: "MANAGER", active: true, userId: { in: teachers.map((t) => t.userId) } } } },
    },
    include: { group: { select: { name: true } } },
  });
  for (const a of slots)
    for (const o of others)
      if (o.weekday === a.weekday && overlaps(a, o)) out.push(`${day(a.weekday)} ${a.startTime}: your teacher also has ${o.group.name} at ${o.startTime}–${o.endTime}`);
  return out;
}

// Replace all slots of the class. Slots that stay keep their id, so today's sessions stay linked to them.
export async function saveSlots(orgId: number, groupId: number, input: z.infer<typeof scheduleSchema>) {
  if (input.slots.some((s) => toMin(s.endTime) <= toMin(s.startTime))) {
    throw new AppError(400, "Check the schedule.", { slots: "Each slot must end after it starts." });
  }
  const conflicts = await findConflicts(orgId, groupId, input.slots);
  if (conflicts.length && !input.force) throw new AppError(409, "Some slots overlap.", {}, { conflicts });

  const org = await prisma.organization.findUniqueOrThrow({ where: { id: orgId } });
  await prisma.$transaction(async (tx) => {
    const old = await tx.scheduleSlot.findMany({ where: { groupId } });
    // sessions of today that nobody has used yet are made again from the new slots
    await tx.session.deleteMany({ where: { groupId, date: dbDate(todayIn(org.timezone)), status: "SCHEDULED", attendances: { none: {} } } });
    const kept = new Set<number>();
    for (const s of input.slots) {
      const data = {
        weekday: s.weekday,
        startTime: s.startTime,
        endTime: s.endTime,
        room: s.room || null,
        validFrom: s.validFrom ? dbDate(s.validFrom) : null,
        validTo: s.validTo ? dbDate(s.validTo) : null,
      };
      const match = old.find((o) => !kept.has(o.id) && (o.id === s.id || (o.weekday === s.weekday && o.startTime === s.startTime && o.endTime === s.endTime)));
      if (match) {
        kept.add(match.id);
        await tx.scheduleSlot.update({ where: { id: match.id }, data });
      } else await tx.scheduleSlot.create({ data: { orgId, groupId, ...data } });
    }
    await tx.scheduleSlot.deleteMany({ where: { id: { in: old.filter((o) => !kept.has(o.id)).map((o) => o.id) } } });
  });
  return listSlots(groupId);
}
