// Business logic for marking attendance. QR scan, class code and kiosk all end in markAttendance(),
// so the rules (who may check in, late or on time, only once) live in one place.
import { Prisma, type AttendanceMethod } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../lib/errors.js";
import { notifySession } from "../../lib/live.js";
import { readQrToken } from "../../lib/qrToken.js";
import { checkinStatus, effectiveTiming } from "../../lib/timing.js";
import { closeSession, makeClassCode } from "../sessions/service.js";

// A user row together with their organization (we need the org's timing as the fallback).
async function loadMember(userId: number) {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { org: true } });
  if (!user || !user.active) throw new AppError(404, "Person not found");
  return user;
}

type Member = Awaited<ReturnType<typeof loadMember>>;

async function markAttendance(
  user: Member,
  session: { id: number; groupId: number; startsAt: Date; status: string },
  method: AttendanceMethod,
) {
  if (session.status !== "LIVE") throw new AppError(410, "This session has ended");

  const inGroup = await prisma.membership.findUnique({ where: { userId_groupId: { userId: user.id, groupId: session.groupId } } });
  if (!inGroup) throw new AppError(403, "You are not in this class");

  if (await prisma.attendance.findUnique({ where: { sessionId_userId: { sessionId: session.id, userId: user.id } } })) {
    throw new AppError(409, "You are already marked for this session");
  }

  const now = new Date();
  const status = checkinStatus(now, session.startsAt, effectiveTiming(user, user.org));
  try {
    await prisma.attendance.create({ data: { sessionId: session.id, userId: user.id, status, method, checkedInAt: now } });
  } catch (e) {
    // Two taps at the same moment: the unique (sessionId, userId) rule stops the second one.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new AppError(409, "You are already marked for this session");
    }
    throw e;
  }
  notifySession(session.id);

  const group = await prisma.group.findUniqueOrThrow({ where: { id: session.groupId }, select: { name: true } });
  return { status, className: group.name, checkedInAt: now, name: user.name };
}

// Student scanned the teacher's rotating QR.
export async function scan(userId: number, token: string) {
  const user = await loadMember(userId);
  const parsed = readQrToken(token);
  if (!parsed) throw new AppError(400, "This is not a MarkIt QR code");

  const session = await prisma.session.findFirst({ where: { id: parsed.sessionId, group: { orgId: user.orgId } } });
  if (!session) throw new AppError(404, "Session not found");
  if (!parsed.fresh) throw new AppError(410, "This QR code has expired. Scan the new one");
  return markAttendance(user, session, "QR");
}

// Student typed the 6-character class code shown on the teacher's screen.
export async function byCode(userId: number, classCode: string) {
  const user = await loadMember(userId);
  const where = { classCode: classCode.toUpperCase(), group: { orgId: user.orgId } };
  // Live sessions have unique codes; an old ended session may share the same code, so look at live first.
  const session =
    (await prisma.session.findFirst({ where: { ...where, status: "LIVE" } })) ??
    (await prisma.session.findFirst({ where, orderBy: { startsAt: "desc" } }));
  if (!session) throw new AppError(404, "No class found with this code");
  return markAttendance(user, session, "CODE");
}

// Gate computer. The person types their ID (or scans their personal QR card, which types the same thing).
export async function kiosk(code: string) {
  const matches = await prisma.user.findMany({
    where: { active: true, role: "MEMBER", OR: [{ code }, { qrToken: code }] },
    include: { org: true },
  });
  if (matches.length === 0) throw new AppError(404, "ID not found");
  if (matches.length > 1) throw new AppError(409, "This ID exists in more than one organization");
  const user = matches[0];

  const memberships = await prisma.membership.findMany({ where: { userId: user.id }, orderBy: { groupId: "asc" } });
  const groupIds = memberships.map((m) => m.groupId);
  if (groupIds.length === 0) throw new AppError(403, "You are not in any class");

  // 1) the person's own live class session, if there is one
  const live = await prisma.session.findFirst({
    where: { groupId: { in: groupIds }, status: "LIVE", isGate: false },
    orderBy: { startsAt: "desc" },
  });
  if (live) return markAttendance(user, live, "KIOSK");

  // 2) otherwise the daily "gate" session of their first class (created on the first check-in of the day)
  return markAttendance(user, await getGateSession(user, groupIds[0]), "KIOSK");
}

async function getGateSession(user: Member, groupId: number) {
  const today = new Date();
  today.setHours(0, 0, 0, 0); // local midnight

  // A gate session from a previous day is closed now ("ended at midnight"), with auto-absent for that day.
  const gates = await prisma.session.findMany({ where: { groupId, isGate: true, status: "LIVE" } });
  for (const g of gates.filter((g) => g.startsAt < today)) await closeSession(g.id);
  const current = gates.find((g) => g.startsAt >= today);
  if (current) return current;

  // The day "starts" at the organization's day start, so lateness is counted from there.
  const [h, m] = user.org.dayStart.split(":").map(Number);
  const startsAt = new Date(today);
  startsAt.setHours(h, m, 0, 0);
  const admin = await prisma.user.findFirstOrThrow({ where: { orgId: user.orgId, role: "ADMIN" }, orderBy: { id: "asc" } });

  return prisma.session.create({
    data: { groupId, startedById: admin.id, startsAt, classCode: await makeClassCode(), isGate: true },
  });
}
