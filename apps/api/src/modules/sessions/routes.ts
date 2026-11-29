// Class sessions: today's list (created from the schedule), one session, start, end, cancel.
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { mustManage, myGroupIds } from "../../lib/access.js";
import { dbDate, todayIn } from "../../lib/localTime.js";
import { prisma } from "../../lib/prisma.js";
import { ensureToday } from "../../lib/sessions.js";
import { sessionView, sessionViews } from "../../lib/sessionView.js";
import { id } from "../../lib/validate.js";
import * as service from "./service.js";

export const sessionsRouter = Router();
sessionsRouter.use(requireAuth, requireRole("ADMIN", "MANAGER"));

sessionsRouter.get("/today", async (req, res) => {
  const user = req.user!;
  const mine = await myGroupIds(user);
  await ensureToday(user.orgId, mine);
  const org = await prisma.organization.findUniqueOrThrow({ where: { id: user.orgId } });
  const sessions = await prisma.session.findMany({
    where: { orgId: user.orgId, groupId: { in: mine }, date: dbDate(todayIn(org.timezone)) },
    orderBy: { startsAt: "asc" },
  });
  res.json(await sessionViews(user.orgId, sessions));
});

sessionsRouter.get("/:id", async (req, res) => {
  const session = await service.findSession(req.user!.orgId, id.parse(req.params.id));
  await mustManage(req.user!, session.groupId);
  res.json(await sessionView(req.user!.orgId, session));
});

sessionsRouter.post("/", async (req, res) => {
  const session = await service.start(req.user!, service.startSchema.parse(req.body));
  res.json(await sessionView(req.user!.orgId, session));
});

sessionsRouter.post("/:id/end", async (req, res) => {
  const session = await service.end(req.user!, id.parse(req.params.id));
  res.json(await sessionView(req.user!.orgId, session));
});

sessionsRouter.post("/:id/cancel", requireRole("ADMIN"), async (req, res) => {
  const message = "Write a reason (3+ characters).";
  const { reason } = z.object({ reason: z.string({ error: message }).trim().min(3, message).max(190) }).parse(req.body);
  const session = await service.cancel(req.user!, id.parse(req.params.id), reason);
  res.json(await sessionView(req.user!.orgId, session));
});
