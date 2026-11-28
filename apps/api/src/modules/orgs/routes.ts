// URLs for the logged-in user's organization. orgId always comes from req.user, never from the client.
import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../lib/errors.js";
import { onboardingSchema, updateOrgSchema } from "./schema.js";
import * as service from "./service.js";

export const orgsRouter = Router();

// Admin only: read my organization (name, type, timing rules).
orgsRouter.get("/current", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const org = await prisma.organization.findUnique({ where: { id: req.user!.orgId } });
  if (!org) throw new AppError(404, "Organization not found");
  res.json({ org });
});

// Admin only: change the attendance rules (day start, late after, working days).
orgsRouter.patch("/current", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const input = updateOrgSchema.parse(req.body);
  res.json({ org: await service.updateOrg(req.user!.orgId, input) });
});

// Admin only: finish the 2-step first-login setup. Works once (409 if already done).
orgsRouter.post("/current/onboarding", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const input = onboardingSchema.parse(req.body);
  await service.finishOnboarding(req.user!.orgId, input);
  res.json({ ok: true });
});
