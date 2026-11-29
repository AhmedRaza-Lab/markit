// Manual corrections. Every change writes the record (source MANUAL), a Correction row (old -> new, reason)
// and an audit log line, all in one transaction.
import type { Attendance, AttendanceStatus, Prisma, Session } from "@prisma/client";
import type { AuthUser } from "../../middleware/auth.js";
import { audit, userActor } from "../../lib/audit.js";
import { leavesOn } from "../../lib/leave.js";
import { dateStr, hhmmIn, isoAt } from "../../lib/localTime.js";
import { statusLabel } from "../../lib/rate.js";
import { toMin } from "../../lib/timing.js";
import type { Timings } from "../../lib/timingLayers.js";

type Input = {
  session: Session & { group: { name: string } };
  student: { id: number; name: string };
  status: AttendanceStatus;
  time?: string; // "09:12" in the organization's time zone
  reason: string;
};

const attended = (s: AttendanceStatus | undefined) => s === "PRESENT" || s === "LATE";

// On approved leave (and did not actually come): the record cannot be changed to anything but Leave.
export async function isLocked(tx: Prisma.TransactionClient, userId: number, date: string, current?: Attendance | null) {
  return !attended(current?.status) && (await leavesOn([userId], date, tx)).has(userId);
}

export async function applyCorrection(tx: Prisma.TransactionClient, user: AuthUser, t: Timings, input: Input) {
  const { session, student, status, time, reason } = input;
  const date = dateStr(session.date);
  const current = await tx.attendance.findUnique({ where: { sessionId_userId: { sessionId: session.id, userId: student.id } } });
  const start = t.effective(session.groupId, session, student.id).startTime.value;

  let checkedInAt = current?.checkedInAt ?? null;
  if (time) checkedInAt = isoAt(date, time, t.tz);
  else if (!checkedInAt && attended(status)) checkedInAt = new Date();
  if (status === "ABSENT" || status === "LEAVE") checkedInAt = null;
  const lateByMin = status === "LATE" && checkedInAt ? Math.max(0, toMin(time ?? hhmmIn(checkedInAt, t.tz)) - toMin(start)) : status === "PRESENT" ? 0 : null;

  const data = {
    status,
    checkedInAt,
    lateByMin,
    source: "MANUAL" as const,
    markedById: user.id,
    markedByDeviceId: null,
    scanEventId: null, // a kiosk "undo" can no longer remove a record a teacher changed
    leaveId: status === "LEAVE" ? ((await leavesOn([student.id], date, tx)).get(student.id) ?? null) : null,
  };
  const saved = await tx.attendance.upsert({
    where: { sessionId_userId: { sessionId: session.id, userId: student.id } },
    update: data,
    create: { sessionId: session.id, userId: student.id, ...data },
  });
  await tx.correction.create({
    data: {
      attendanceId: saved.id,
      byId: user.id,
      fromStatus: current?.status ?? null,
      toStatus: status,
      fromTime: current?.checkedInAt ?? null,
      toTime: checkedInAt,
      reason,
    },
  });
  await audit(tx, userActor(user), {
    action: "CORRECTION",
    target: `${student.name} · ${session.group.name}`,
    before: statusLabel(current?.status),
    after: statusLabel(status),
    reason,
  });
}
