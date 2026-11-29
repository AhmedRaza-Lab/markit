// The Attendance pages: session list, the records of one session, and corrections (one or many).
import { Router } from "express";
import { z } from "zod";
import { requireAuth, type AuthUser } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { mustManage, myGroupIds } from "../../lib/access.js";
import { AppError } from "../../lib/errors.js";
import { dateStr, dbDate, monthStartOf, todayIn } from "../../lib/localTime.js";
import { prisma } from "../../lib/prisma.js";
import { ensureToday } from "../../lib/sessions.js";
import { activeMember, recordViews, sessionViews } from "../../lib/sessionView.js";
import { loadTiming } from "../../lib/timingLayers.js";
import { hhmm, id, optDate, optId, pageFields } from "../../lib/validate.js";
import { applyCorrection, isLocked } from "./service.js";

export const attendanceRouter = Router();
attendanceRouter.use(requireAuth, requireRole("ADMIN", "MANAGER"));

attendanceRouter.get("/sessions", async (req, res) => {
  const q = z
    .object({
      from: optDate,
      to: optDate,
      departmentId: optId,
      classId: optId,
      teacherId: optId,
      status: z.preprocess((v) => v || undefined, z.enum(["SCHEDULED", "LIVE", "ENDED", "CANCELLED"]).optional()),
      ...pageFields,
    })
    .parse(req.query);
  const user = req.user!;
  const mine = await myGroupIds(user);
  await ensureToday(user.orgId, mine);
  const org = await prisma.organization.findUniqueOrThrow({ where: { id: user.orgId } });
  const today = todayIn(org.timezone);
  const to = q.to && q.to < today ? q.to : today; // never list future days
  const where = {
    orgId: user.orgId,
    groupId: { in: q.classId ? mine.filter((g) => g === q.classId) : mine },
    date: { gte: dbDate(q.from ?? monthStartOf(today)), lte: dbDate(to) },
    status: q.status,
    group: {
      departmentId: q.departmentId,
      ...(q.teacherId ? { enrollments: { some: { userId: q.teacherId, role: "MANAGER" as const, active: true } } } : {}),
    },
  };
  const [total, sessions] = await Promise.all([
    prisma.session.count({ where }),
    prisma.session.findMany({ where, orderBy: { startsAt: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
  ]);
  res.json({ items: await sessionViews(user.orgId, sessions), page: q.page, pageSize: q.pageSize, total });
});

async function managedSession(user: AuthUser, sessionId: number) {
  const session = await prisma.session.findFirst({ where: { id: sessionId, orgId: user.orgId }, include: { group: { select: { name: true } } } });
  if (!session) throw new AppError(404, "Session not found");
  await mustManage(user, session.groupId);
  return session;
}

// One record per enrolled student, plus anyone marked who is not enrolled ("Mark anyway").
attendanceRouter.get("/records", async (req, res) => {
  const { sessionId } = z.object({ sessionId: id }).parse(req.query);
  const session = await managedSession(req.user!, sessionId);
  const marked = await prisma.attendance.findMany({ where: { sessionId }, select: { userId: true } });
  // an ended session shows the people it has results for; a running one also shows who is still expected
  const members =
    session.status === "ENDED"
      ? []
      : await prisma.enrollment.findMany({ where: { groupId: session.groupId, ...activeMember }, select: { userId: true } });
  const userIds = [...new Set([...members, ...marked].map((x) => x.userId))];
  const people = await prisma.user.findMany({ where: { id: { in: userIds } }, orderBy: { name: "asc" }, select: { id: true } });
  res.json(await recordViews(req.user!.orgId, people.map((p) => ({ sessionId, userId: p.id }))));
});

const message = "Write a reason (3+ characters).";
const reason = z.string({ error: message }).trim().min(3, message).max(190);
const status = z.enum(["PRESENT", "LATE", "ABSENT", "LEAVE"]);

// The :id in the URL may be 0 or negative (no record yet), so the body says who and which session.
attendanceRouter.post("/records/:id/correct", async (req, res) => {
  const input = z.object({ sessionId: id, userId: id, status, time: hhmm.optional(), reason }).parse(req.body);
  const user = req.user!;
  const session = await managedSession(user, input.sessionId);
  if (session.status === "CANCELLED") throw new AppError(409, "This session was cancelled.");
  const student = await prisma.user.findFirst({ where: { id: input.userId, orgId: user.orgId, role: "MEMBER" } });
  if (!student) throw new AppError(404, "Record not found");
  const t = await loadTiming(user.orgId);
  await prisma.$transaction(async (tx) => {
    const current = await tx.attendance.findUnique({ where: { sessionId_userId: { sessionId: session.id, userId: student.id } } });
    if (input.status !== "LEAVE" && (await isLocked(tx, student.id, dateStr(session.date), current))) {
      throw new AppError(409, "This student has approved leave for the day.");
    }
    await applyCorrection(tx, user, t, { session, student, status: input.status, time: input.time, reason: input.reason });
  });
  res.json((await recordViews(user.orgId, [{ sessionId: session.id, userId: student.id }]))[0]);
});

// Used by "Save attendance" on the roster and by bulk correct. Locked and unchanged records are skipped.
attendanceRouter.post("/records/bulk-correct", async (req, res) => {
  const input = z.object({ items: z.array(z.object({ sessionId: id, userId: id })).max(500), status, reason }).parse(req.body);
  const user = req.user!;
  const sessions = new Map<number, Awaited<ReturnType<typeof managedSession>>>();
  for (const sessionId of new Set(input.items.map((i) => i.sessionId))) sessions.set(sessionId, await managedSession(user, sessionId));
  const students = await prisma.user.findMany({ where: { orgId: user.orgId, role: "MEMBER", id: { in: input.items.map((i) => i.userId) } } });
  const t = await loadTiming(user.orgId);

  const changed = await prisma.$transaction(
    async (tx) => {
      let count = 0;
      for (const item of input.items) {
        const session = sessions.get(item.sessionId)!;
        const student = students.find((s) => s.id === item.userId);
        if (!student || session.status === "CANCELLED") continue;
        const current = await tx.attendance.findUnique({ where: { sessionId_userId: item } });
        if (current?.status === input.status || (await isLocked(tx, student.id, dateStr(session.date), current))) continue;
        await applyCorrection(tx, user, t, { session, student, status: input.status, reason: input.reason });
        count++;
      }
      return count;
    },
    { timeout: 60_000 },
  );
  res.json({ changed });
});
