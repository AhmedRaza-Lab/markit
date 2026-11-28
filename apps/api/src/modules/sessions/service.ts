// Business logic for sessions (one live attendance round for a class).
// Every query is limited to the caller's organization (through the group).
import { randomInt } from "node:crypto";
import QRCode from "qrcode";
import type { AttendanceStatus, Role } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../lib/errors.js";
import { notifySession } from "../../lib/live.js";
import { makeQrToken } from "../../lib/qrToken.js";
import { effectiveTiming, isWorkingDay } from "../../lib/timing.js";
import { groupWhere, monthRange } from "../../lib/stats.js";

type Caller = { id: number; orgId: number; role: Role };

const select = {
  id: true,
  groupId: true,
  startsAt: true,
  endsAt: true,
  classCode: true,
  status: true,
  isGate: true,
  group: { select: { name: true } },
} as const;

// No 0/O/1/I so students can read the code from a screen without mistakes.
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export async function makeClassCode(): Promise<string> {
  for (;;) {
    let code = "";
    for (let i = 0; i < 6; i++) code += CODE_CHARS[randomInt(CODE_CHARS.length)];
    // Must be unique among live sessions, so a code points to exactly one class.
    if (!(await prisma.session.findFirst({ where: { classCode: code, status: "LIVE" } }))) return code;
  }
}

// Loads a session of the caller's org and checks the caller may control it.
// ADMIN: any class. MANAGER: only classes where they are `isManager`.
async function getControllableSession(caller: Caller, sessionId: number) {
  const session = await prisma.session.findFirst({ where: { id: sessionId, group: { orgId: caller.orgId } } });
  if (!session) throw new AppError(404, "Session not found");
  await assertCanControl(caller, session.groupId);
  return session;
}

async function assertCanControl(caller: Caller, groupId: number) {
  if (caller.role === "ADMIN") return;
  const link = await prisma.membership.findUnique({ where: { userId_groupId: { userId: caller.id, groupId } } });
  if (!link?.isManager) throw new AppError(403, "You are not a manager of this class");
}

// Classes the caller may start a session for (the "pick a class" list).
export function myGroups(caller: Caller) {
  return prisma.group.findMany({ where: groupWhere(caller), select: { id: true, name: true }, orderBy: { name: "asc" } });
}

export async function startSession(caller: Caller, groupId: number) {
  const group = await prisma.group.findFirst({ where: { id: groupId, orgId: caller.orgId } });
  if (!group) throw new AppError(404, "Group not found");
  await assertCanControl(caller, groupId);

  // The daily gate session (kiosk) does not count, it can run next to a normal class session.
  if (await prisma.session.findFirst({ where: { groupId, status: "LIVE", isGate: false } })) {
    throw new AppError(409, "This class already has a live session");
  }

  return prisma.session.create({
    data: { groupId, startedById: caller.id, startsAt: new Date(), classCode: await makeClassCode() },
    select,
  });
}

// Midnight (UTC) of the session's local date: the format of the `@db.Date` leave columns.
function leaveDate(date: Date) {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
}

// Ends a session and, in the same transaction, marks everyone in the class who has no row yet:
// LEAVE if an approved leave covers the day, nothing if it is not a working day for them, else ABSENT.
export async function closeSession(sessionId: number) {
  const session = await prisma.session.findUniqueOrThrow({
    where: { id: sessionId },
    include: { group: { include: { org: true } } },
  });
  if (session.status === "ENDED") throw new AppError(409, "Session already ended");

  const members = await prisma.membership.findMany({
    where: { groupId: session.groupId, isManager: false, user: { role: "MEMBER", active: true } },
    include: { user: true },
  });
  const done = await prisma.attendance.findMany({ where: { sessionId }, select: { userId: true } });
  const doneIds = new Set(done.map((a) => a.userId));

  const day = leaveDate(session.startsAt);
  const onLeave = await prisma.leaveRequest.findMany({
    where: { status: "APPROVED", fromDate: { lte: day }, toDate: { gte: day }, userId: { in: members.map((m) => m.userId) } },
    select: { userId: true },
  });
  const leaveIds = new Set(onLeave.map((l) => l.userId));

  const rows: { sessionId: number; userId: number; status: AttendanceStatus; method: "MANUAL" }[] = [];
  for (const { user } of members) {
    if (doneIds.has(user.id)) continue;
    if (!isWorkingDay(session.startsAt, effectiveTiming(user, session.group.org))) continue;
    rows.push({ sessionId, userId: user.id, status: leaveIds.has(user.id) ? "LEAVE" : "ABSENT", method: "MANUAL" });
  }

  const [ended] = await prisma.$transaction([
    prisma.session.update({ where: { id: sessionId }, data: { status: "ENDED", endsAt: new Date() }, select }),
    prisma.attendance.createMany({ data: rows }),
  ]);
  notifySession(sessionId);
  return ended;
}

export async function endSession(caller: Caller, sessionId: number) {
  await getControllableSession(caller, sessionId);
  return closeSession(sessionId);
}

// ADMIN sees all sessions of the org; a MANAGER only the classes they manage.
// Optional filters: status, one class, one month ("2026-11"). Each session comes with its attendance counts.
export async function listSessions(caller: Caller, filters: { status?: "LIVE" | "ENDED"; groupId?: number; month?: string }) {
  const { status, groupId, month } = filters;
  const range = month ? monthRange(month) : null;
  const sessions = await prisma.session.findMany({
    where: {
      group: groupWhere(caller),
      ...(groupId ? { groupId } : {}),
      ...(status ? { status } : {}),
      ...(range ? { startsAt: { gte: range.start, lt: range.end } } : {}),
    },
    select,
    orderBy: { startsAt: "desc" },
    take: 200,
  });

  const grouped = await prisma.attendance.groupBy({
    by: ["sessionId", "status"],
    where: { sessionId: { in: sessions.map((s) => s.id) } },
    _count: true,
  });
  return sessions.map((s) => {
    const n = (st: string) => grouped.find((g) => g.sessionId === s.id && g.status === st)?._count ?? 0;
    return { ...s, counts: { present: n("PRESENT"), late: n("LATE"), absent: n("ABSENT"), leave: n("LEAVE") } };
  });
}

// The current QR (token + picture) for a live session. The teacher page asks again every time it expires.
export async function getSessionQr(caller: Caller, sessionId: number) {
  const session = await getControllableSession(caller, sessionId);
  if (session.status !== "LIVE") throw new AppError(409, "Session already ended");
  const { token, secondsLeft } = makeQrToken(sessionId);
  const svg = await QRCode.toString(token, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  return { token, secondsLeft, classCode: session.classCode, svg };
}

// Everything the live page shows: every class member with their result so far, plus the counts.
export async function getSnapshot(caller: Caller, sessionId: number) {
  const session = await getControllableSession(caller, sessionId);
  const [members, attendances] = await Promise.all([
    prisma.membership.findMany({
      where: { groupId: session.groupId, isManager: false, user: { role: "MEMBER", active: true } },
      select: { user: { select: { id: true, name: true, code: true } } },
    }),
    prisma.attendance.findMany({ where: { sessionId } }),
  ]);
  const byUser = new Map(attendances.map((a) => [a.userId, a]));

  const rows = members
    .map(({ user }) => {
      const a = byUser.get(user.id);
      return {
        userId: user.id,
        name: user.name,
        code: user.code,
        status: a?.status ?? null, // null = not checked in yet
        method: a?.method ?? null,
        checkedInAt: a?.checkedInAt ?? null,
      };
    })
    .sort((x, y) => x.name.localeCompare(y.name));

  const count = (s: AttendanceStatus) => rows.filter((r) => r.status === s).length;
  const counts = {
    total: rows.length,
    present: count("PRESENT"),
    late: count("LATE"),
    absent: count("ABSENT"),
    leave: count("LEAVE"),
    notYet: rows.filter((r) => r.status === null).length,
  };

  const { id, groupId, startsAt, endsAt, classCode, status, isGate } = session;
  return { session: { id, groupId, startsAt, endsAt, classCode, status, isGate }, rows, counts };
}

// Teacher fixes one person's result by hand (forgot phone, wrong mark...).
export async function setManual(caller: Caller, sessionId: number, userId: number, status: AttendanceStatus) {
  const session = await getControllableSession(caller, sessionId);
  const link = await prisma.membership.findUnique({ where: { userId_groupId: { userId, groupId: session.groupId } } });
  if (!link) throw new AppError(404, "This person is not in the class");

  const checkedInAt = status === "PRESENT" || status === "LATE" ? new Date() : null;
  await prisma.attendance.upsert({
    where: { sessionId_userId: { sessionId, userId } },
    create: { sessionId, userId, status, method: "MANUAL", checkedInAt },
    update: { status, method: "MANUAL", checkedInAt },
  });
  notifySession(sessionId);
}
