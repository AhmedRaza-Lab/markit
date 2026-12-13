// POST /scans, the heart of V1 (Backend Plan §5). A staff member scans into the session on their screen; a kiosk
// sends only the card, and the server picks the session. Every outcome (accepted or not) is saved as a ScanEvent.
import { randomBytes } from "node:crypto";
import { Prisma, type Device, type ScanResult, type Session, type User } from "@prisma/client";
import { z } from "zod";
import type { AuthUser } from "../../middleware/auth.js";
import { canManageGroup } from "../../lib/access.js";
import { findByToken } from "../../lib/credential.js";
import { AppError } from "../../lib/errors.js";
import { addDays, dateStr, dbDate, hhmmIn, minutesSince, todayIn } from "../../lib/localTime.js";
import { prisma } from "../../lib/prisma.js";
import { statusLabel } from "../../lib/rate.js";
import { ensureDay, ensureToday } from "../../lib/sessions.js";
import { ref } from "../../lib/sessionView.js";
import { fromMin, statusAt, toMin } from "../../lib/timing.js";
import { loadTiming, type Timings } from "../../lib/timingLayers.js";
import { rulesOf } from "../classes/service.js";

export const scanSchema = z.object({
  token: z.string().trim().min(1, "Nothing was scanned.").max(200),
  byCode: z.boolean().optional(), // kiosk number pad: the person typed their ID
  sessionId: z.number().int().positive().optional(),
  clientEventId: z.uuid(),
  scannedAt: z.iso.datetime().optional(), // accepted but not used in V1: the server clock decides
  deviceKey: z.string().max(100).optional(),
});
export type ScanInput = z.infer<typeof scanSchema>;
export type Caller = { orgId: number; user?: AuthUser; device?: Device };

type Response = {
  result: ScanResult;
  message: string;
  student?: ReturnType<typeof ref>;
  status?: "PRESENT" | "LATE" | "ABSENT";
  checkInAt?: string;
  lateByMin?: number;
  firstScanAt?: string;
  session?: { id: number; groupName: string };
  scanEventId?: number;
  undoToken?: string;
};
type Found = { user?: User; credentialId?: number; session?: Session };

export async function scan(caller: Caller, input: ScanInput): Promise<Response> {
  if (input.byCode && !caller.device) throw new AppError(403, "Only a kiosk can check in by ID.");
  // the teacher scanner may only use sessions of its own classes (checked before anything about the card)
  if (caller.user && input.sessionId) {
    const s = await prisma.session.findFirst({ where: { id: input.sessionId, orgId: caller.orgId } });
    if (s && !(await canManageGroup(caller.user, s.groupId))) throw new AppError(403, "You can only scan in your own classes.");
  }
  // two scans at the same moment can collide on a unique key: the second try sees the first one's result
  for (let attempt = 1; ; attempt++) {
    const earlier = await prisma.scanEvent.findUnique({ where: { orgId_clientEventId: { orgId: caller.orgId, clientEventId: input.clientEventId } } });
    if (earlier?.response) return earlier.response as unknown as Response; // a retried request: same answer, no second event
    try {
      return await handle(caller, input);
    } catch (e) {
      const collision = e instanceof Prisma.PrismaClientKnownRequestError && (e.code === "P2002" || e.code === "P2034");
      if (!collision || attempt >= 3) throw e;
    }
  }
}

// Saves a scan that did not mark anyone, and returns its answer.
async function reject(caller: Caller, input: ScanInput, result: ScanResult, message: string, found: Found, extra: Partial<Response> = {}, sessionName?: string) {
  const response: Response = {
    result,
    message,
    student: found.user ? ref(found.user) : undefined,
    session: found.session && sessionName ? { id: found.session.id, groupName: sessionName } : undefined,
    ...extra,
  };
  await prisma.scanEvent.create({ data: { ...eventData(caller, input, found), result, response } });
  return response;
}

const eventData = (caller: Caller, input: ScanInput, found: Found) => ({
  orgId: caller.orgId,
  clientEventId: input.clientEventId,
  sessionId: found.session?.id,
  userId: found.user?.id,
  credentialId: found.credentialId,
  deviceId: caller.device?.id,
  scannedById: caller.user?.id,
});

async function handle(caller: Caller, input: ScanInput): Promise<Response> {
  const found: Found = {};

  // 1. Who?
  if (input.byCode) {
    found.user = (await prisma.user.findFirst({ where: { orgId: caller.orgId, code: input.token } })) ?? undefined;
    if (!found.user) return reject(caller, input, "UNKNOWN", "Not a MarkIt card.", found);
  } else {
    const credential = await findByToken(caller.orgId, input.token);
    if (!credential) return reject(caller, input, "UNKNOWN", "Not a MarkIt card.", found);
    found.user = credential.user;
    found.credentialId = credential.id;
    if (credential.revokedAt) return reject(caller, input, "REVOKED", "Card replaced. See the office.", found);
  }
  const holder = found.user;
  if (!holder.active) return reject(caller, input, "INACTIVE", "Account inactive. See the office.", found);

  // 2. Which session?
  const now = new Date();
  const t = await loadTiming(caller.orgId);
  if (caller.device) {
    found.session = await kioskSession(caller.orgId, caller.device, holder.id, now, t);
    if (!found.session) return reject(caller, input, "NO_SESSION", "No class for you right now.", found);
  } else {
    if (!input.sessionId) return reject(caller, input, "NO_SESSION", "Open a session first.", found);
    found.session = (await prisma.session.findFirst({ where: { id: input.sessionId, orgId: caller.orgId } })) ?? undefined;
    if (!found.session) return reject(caller, input, "NO_SESSION", "That session no longer exists.", found);
  }
  const session = found.session;
  const group = await prisma.group.findUniqueOrThrow({ where: { id: session.groupId } });
  const no = (result: ScanResult, message: string, extra: Partial<Response> = {}) => reject(caller, input, result, message, found, extra, group.name);

  // 3. In this class? Open? Already marked?
  const enrolled = await prisma.enrollment.findFirst({ where: { userId: holder.id, groupId: session.groupId, role: "MEMBER", active: true } });
  if (!enrolled) return no("WRONG_CLASS", `Not in ${group.name}.`);
  if (session.status === "ENDED" || session.status === "CANCELLED") return no("CLOSED", "This session is closed.");

  const current = await prisma.attendance.findUnique({ where: { sessionId_userId: { sessionId: session.id, userId: holder.id } } });
  if (current && (current.status === "PRESENT" || current.status === "LATE")) {
    const at = current.checkedInAt ?? current.updatedAt;
    return no("DUPLICATE", `Already marked ${statusLabel(current.status)} at ${hhmmIn(at, t.tz)}.`, { status: current.status, firstScanAt: at.toISOString() });
  }

  // 4. On time? (organization time zone, server clock)
  const timing = t.effective(session.groupId, session, holder.id);
  const arrival = statusAt(timing, minutesSince(dateStr(session.date), now, t.tz));
  if (arrival.result === "TOO_EARLY") {
    return no("TOO_EARLY", `Too early. Scans open at ${fromMin(toMin(timing.startTime.value) - timing.opensBeforeMin.value)}.`);
  }
  if (arrival.result === "CLOSED") return no("CLOSED", "This session is closed.");

  // 5. Mark it. A scan also wins over approved leave: the person came.
  const undoToken = caller.device ? randomBytes(12).toString("base64url") : undefined;
  return prisma.$transaction(async (tx) => {
    const event = await tx.scanEvent.create({
      data: { ...eventData(caller, input, found), result: "ACCEPTED", lateByMin: arrival.lateByMin, scannedAt: now, undoToken },
    });
    const data = {
      status: arrival.status,
      checkedInAt: now,
      lateByMin: arrival.lateByMin,
      source: caller.device ? ("KIOSK" as const) : ("QR_SCAN" as const),
      markedById: caller.user?.id ?? null,
      markedByDeviceId: caller.device?.id ?? null,
      scanEventId: event.id,
      leaveId: null,
    };
    // `create` fails if somebody else marked this person a moment ago -> the outer loop then answers "already marked"
    if (current) await tx.attendance.update({ where: { id: current.id }, data });
    else await tx.attendance.create({ data: { sessionId: session.id, userId: holder.id, ...data } });
    // the first scan opens a session that was still waiting
    await tx.session.updateMany({ where: { id: session.id, status: "SCHEDULED" }, data: { status: "LIVE", startedById: caller.user?.id } });

    const response: Response = {
      result: "ACCEPTED",
      message: arrival.status === "PRESENT" ? "Present" : arrival.status === "LATE" ? `Late by ${arrival.lateByMin} min` : "Counted as Absent (after the cutoff)",
      student: ref(holder),
      status: arrival.status,
      checkInAt: now.toISOString(),
      lateByMin: arrival.lateByMin,
      session: { id: session.id, groupName: group.name },
      scanEventId: event.id,
      undoToken,
    };
    await tx.scanEvent.update({ where: { id: event.id }, data: { response } });
    return response;
  });
}

// Open sessions of the person's classes whose scan window contains "now"; the nearest start wins.
// Near midnight it also looks at yesterday (a window that runs past midnight) and tomorrow (a class right after
// midnight that already opens before it), so a session's own date is used for its clock (ADR-020).
async function kioskSession(orgId: number, device: Device, userId: number, now: Date, t: Timings) {
  await ensureToday(orgId);
  const today = todayIn(t.tz);
  const dates = [addDays(today, -1), today];
  // the longest "opens before" is 240 minutes, so tomorrow only matters in the last 4 hours of today
  if (minutesSince(today, now, t.tz) >= 1440 - 240) {
    await ensureDay(orgId, addDays(today, 1), undefined, t);
    dates.push(addDays(today, 1));
  }
  const enrollments = await prisma.enrollment.findMany({
    where: { userId, role: "MEMBER", active: true, group: { orgId, archivedAt: null, id: device.boundGroupId ?? undefined } },
    include: { group: true },
  });
  const groupIds = enrollments.filter((e) => rulesOf(e.group).kiosk).map((e) => e.groupId);
  const sessions = await prisma.session.findMany({
    where: { orgId, groupId: { in: groupIds }, date: { in: dates.map(dbDate) }, status: { in: ["SCHEDULED", "LIVE"] } },
  });
  return sessions
    .map((s) => {
      const minute = minutesSince(dateStr(s.date), now, t.tz); // minutes from midnight of the session's own day
      const timing = t.effective(s.groupId, s);
      const start = toMin(timing.startTime.value);
      const open = minute >= start - timing.opensBeforeMin.value && minute < toMin(timing.endTime.value) + timing.closesAfterEndMin.value;
      return { session: s, open, distance: Math.abs(start - minute) };
    })
    .filter((c) => c.open)
    .sort((a, b) => a.distance - b.distance)[0]?.session;
}
