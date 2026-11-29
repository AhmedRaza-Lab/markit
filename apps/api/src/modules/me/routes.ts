// "Me": my QR card, today's classes with my result, and my history. The id always comes from the login.
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { memberGroupIds } from "../../lib/access.js";
import { ensureCredential, qrSvg, tokenFor } from "../../lib/credential.js";
import { dbDate, monthStartOf, todayIn } from "../../lib/localTime.js";
import { prisma } from "../../lib/prisma.js";
import { countStatuses, rate } from "../../lib/rate.js";
import { ensureToday } from "../../lib/sessions.js";
import { recordViews, sessionViews } from "../../lib/sessionView.js";
import { loadTiming } from "../../lib/timingLayers.js";
import { optDate } from "../../lib/validate.js";
import { recordsOfStudent } from "../students/service.js";

export const meRouter = Router();
meRouter.use(requireAuth);

meRouter.get("/qr", async (req, res) => {
  const { id: userId, orgId } = req.user!;
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: { org: true, enrollments: { where: { active: true, group: { archivedAt: null } }, include: { group: true } } },
  });
  const card = await ensureCredential(prisma, orgId, userId);
  const token = tokenFor(orgId, userId, card.version);
  res.json({
    svg: await qrSvg(token),
    token,
    version: card.version,
    issuedAt: card.issuedAt.toISOString(),
    name: user.name,
    code: user.code ?? "",
    orgName: user.org.name,
    classes: user.enrollments.map((e) => e.group.name),
    revoked: false,
  });
});

meRouter.get("/today", async (req, res) => {
  const { id: userId, orgId } = req.user!;
  const mine = await memberGroupIds(userId);
  await ensureToday(orgId, mine);
  const t = await loadTiming(orgId);
  const today = todayIn(t.tz);
  const sessions = await prisma.session.findMany({
    where: { groupId: { in: mine }, date: dbDate(today), status: { not: "CANCELLED" } },
    orderBy: { startsAt: "asc" },
  });
  const [views, marked, month] = await Promise.all([
    sessionViews(orgId, sessions, t),
    prisma.attendance.findMany({ where: { userId, sessionId: { in: sessions.map((s) => s.id) } } }),
    prisma.attendance.findMany({
      where: { userId, session: { status: { not: "CANCELLED" }, date: { gte: dbDate(monthStartOf(today)) } } },
      select: { status: true },
    }),
  ]);
  const records = await recordViews(orgId, marked.map((m) => ({ sessionId: m.sessionId, userId })), t);
  const counts = countStatuses(month);
  res.json({
    classes: views.map((session, i) => ({
      session,
      timing: t.effective(sessions[i].groupId, sessions[i], userId),
      record: records.find((r) => r.sessionId === session.id),
    })),
    month: { ...counts, percent: rate(counts) },
  });
});

meRouter.get("/records", async (req, res) => {
  const q = z.object({ from: optDate, to: optDate }).parse(req.query);
  res.json(await recordsOfStudent(req.user!.orgId, req.user!.id, q.from, q.to));
});
