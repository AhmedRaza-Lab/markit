// Starting, ending and cancelling a class session.
import { z } from "zod";
import type { AuthUser } from "../../middleware/auth.js";
import { mustManage } from "../../lib/access.js";
import { audit, userActor } from "../../lib/audit.js";
import { AppError } from "../../lib/errors.js";
import { leavesOn } from "../../lib/leave.js";
import { dateStr, dbDate, hhmmIn, isoAt, todayIn } from "../../lib/localTime.js";
import { prisma } from "../../lib/prisma.js";
import { activeMember } from "../../lib/sessionView.js";
import { fromMin, toMin } from "../../lib/timing.js";
import { columnsOf, loadTiming } from "../../lib/timingLayers.js";
import { assertTiming, timingSchema } from "../../lib/validate.js";

export const startSchema = z.object({
  groupId: z.number().int().positive(),
  scheduleSlotId: z.number().int().positive().optional(),
  sessionId: z.number().int().positive().optional(),
  override: timingSchema.optional(), // "today only" timing
});

export async function findSession(orgId: number, sessionId: number) {
  const session = await prisma.session.findFirst({ where: { id: sessionId, orgId } });
  if (!session) throw new AppError(404, "Session not found");
  return session;
}

// SCHEDULED -> LIVE, or (without a scheduled one) an extra session of one hour starting now.
export async function start(user: AuthUser, input: z.infer<typeof startSchema>) {
  await mustManage(user, input.groupId);
  if (await prisma.session.count({ where: { groupId: input.groupId, status: "LIVE" } })) {
    throw new AppError(409, "This class already has a live session.");
  }
  const t = await loadTiming(user.orgId);
  const today = todayIn(t.tz);

  let session = input.sessionId
    ? await findSession(user.orgId, input.sessionId)
    : input.scheduleSlotId
      ? await prisma.session.findFirst({ where: { groupId: input.groupId, scheduleSlotId: input.scheduleSlotId, date: dbDate(today), status: "SCHEDULED" } })
      : null;
  if (session && session.groupId !== input.groupId) throw new AppError(404, "Session not found");
  if (session && session.status !== "SCHEDULED") {
    throw new AppError(409, session.status === "CANCELLED" ? "This session was cancelled." : "This session has already ended.");
  }

  // times of an extra session: now until one hour later (not past midnight)
  const now = hhmmIn(new Date(), t.tz);
  const date = session ? dateStr(session.date) : today;
  const override = input.override ?? {};
  const startTime = override.startTime ?? (session ? hhmmIn(session.startsAt, t.tz) : now);
  const endTime = override.endTime ?? (session ? hhmmIn(session.endsAt, t.tz) : fromMin(Math.min(toMin(startTime) + 60, 23 * 60 + 59)));
  if (Object.keys(override).length) {
    // check the result, e.g. a new start time that is after the class ends
    assertTiming({ ...override, startTime, endTime });
  }
  const times = { startsAt: isoAt(date, startTime, t.tz), endsAt: isoAt(date, endTime, t.tz) };

  return prisma.$transaction(async (tx) => {
    const live = session
      ? await tx.session.update({ where: { id: session.id }, data: { ...times, status: "LIVE", startedById: user.id } })
      : await tx.session.create({ data: { orgId: user.orgId, groupId: input.groupId, date: dbDate(date), ...times, status: "LIVE", startedById: user.id } });
    if (Object.keys(override).length) {
      await tx.timingPolicy.create({ data: { orgId: user.orgId, scopeType: "SESSION", scopeId: live.id, ...columnsOf(override) } });
    }
    return live;
  });
}

// LIVE -> ENDED. Everyone not marked becomes Absent, or Leave when approved leave covers the day.
export async function end(user: AuthUser, sessionId: number) {
  const session = await findSession(user.orgId, sessionId);
  await mustManage(user, session.groupId);
  return prisma.$transaction(async (tx) => {
    // only one request can end it
    const changed = await tx.session.updateMany({ where: { id: session.id, status: "LIVE" }, data: { status: "ENDED", endedAt: new Date() } });
    if (changed.count === 0) throw new AppError(409, "This session is not live.");
    const members = await tx.enrollment.findMany({ where: { groupId: session.groupId, ...activeMember }, select: { userId: true } });
    const marked = new Set((await tx.attendance.findMany({ where: { sessionId: session.id }, select: { userId: true } })).map((a) => a.userId));
    const missing = members.map((m) => m.userId).filter((u) => !marked.has(u));
    const onLeave = await leavesOn(missing, dateStr(session.date), tx);
    await tx.attendance.createMany({
      skipDuplicates: true,
      data: missing.map((userId) => {
        const leaveId = onLeave.get(userId);
        return leaveId
          ? { sessionId: session.id, userId, status: "LEAVE" as const, source: "LEAVE" as const, leaveId }
          : { sessionId: session.id, userId, status: "ABSENT" as const, source: "AUTO_ABSENT" as const };
      }),
    });
    return tx.session.findUniqueOrThrow({ where: { id: session.id } });
  });
}

// A cancelled session marks nobody absent and is left out of every rate.
export async function cancel(user: AuthUser, sessionId: number, reason: string) {
  const session = await findSession(user.orgId, sessionId);
  const group = await mustManage(user, session.groupId);
  return prisma.$transaction(async (tx) => {
    const changed = await tx.session.updateMany({
      where: { id: session.id, status: { in: ["SCHEDULED", "LIVE"] } },
      data: { status: "CANCELLED", cancelReason: reason },
    });
    if (changed.count === 0) throw new AppError(409, "Only a scheduled or live session can be cancelled.");
    await audit(tx, userActor(user), {
      action: "SESSION_CANCEL",
      target: `${group.name} · ${dateStr(session.date)}`,
      before: session.status === "LIVE" ? "Live" : "Scheduled",
      after: "Cancelled",
      reason,
    });
    return tx.session.findUniqueOrThrow({ where: { id: session.id } });
  });
}
