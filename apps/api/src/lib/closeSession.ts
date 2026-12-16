// Ending one LIVE session: everyone not marked becomes Absent, or Leave when approved leave covers the day.
// Shared by the End button (modules/sessions) and the automatic end of forgotten sessions (lib/autoEnd.ts).
import type { Prisma, Session } from "@prisma/client";
import { leavesOn } from "./leave.js";
import { dateStr } from "./localTime.js";
import { activeMember } from "./sessionView.js";

// Ends one LIVE session inside a transaction. Returns false when it was not live any more (someone else ended it).
// Used by the End button and by the automatic end of forgotten sessions (lib/autoEnd.ts).
export async function closeSession(tx: Prisma.TransactionClient, session: Session) {
  // only one request can end it
  const changed = await tx.session.updateMany({ where: { id: session.id, status: "LIVE" }, data: { status: "ENDED", endedAt: new Date() } });
  if (changed.count === 0) return false;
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
  return true;
}

