// URLs for members (admin only for now). orgId always comes from req.user.
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { createMemberSchema, importSchema, listQuerySchema, resetPasswordSchema, timingSchema, updateMemberSchema } from "./schema.js";
import * as service from "./service.js";

export const membersRouter = Router();

membersRouter.use(requireAuth, requireRole("ADMIN"));

// The members table: GET /members?search=&groupId=&role=&page=
membersRouter.get("/", async (req, res) => {
  res.json(await service.listMembers(req.user!.orgId, listQuerySchema.parse(req.query)));
});

// People with a custom timing (shown in Settings → Custom timings).
membersRouter.get("/timings", async (req, res) => {
  res.json({ members: await service.listCustomTimings(req.user!.orgId) });
});

// Quick search for the picker: GET /members/lookup?q=ayesha
membersRouter.get("/lookup", async (req, res) => {
  const q = z.string().trim().min(1).max(50).parse(req.query.q);
  res.json({ members: await service.lookup(req.user!.orgId, q) });
});

// Add one member (admin sets the password).
membersRouter.post("/", async (req, res) => {
  const input = createMemberSchema.parse(req.body);
  res.status(201).json({ member: await service.createMember(req.user!.orgId, input) });
});

// Excel import: the browser sends the rows as JSON. { dryRun: true } = preview only, { dryRun: false } = save the valid rows.
membersRouter.post("/import", async (req, res) => {
  const { rows, dryRun } = importSchema.parse(req.body);
  res.json(await service.importMembers(req.user!.orgId, rows, dryRun));
});

// Edit details / role / classes, or deactivate (active: false).
membersRouter.patch("/:id", async (req, res) => {
  const id = z.coerce.number().int().positive().parse(req.params.id);
  const input = updateMemberSchema.parse(req.body);
  res.json({ member: await service.updateMember(req.user!.orgId, req.user!.id, id, input) });
});

// Personal QR for the ID card: { name, code, orgName, svg }.
membersRouter.get("/:id/qr", async (req, res) => {
  const id = z.coerce.number().int().positive().parse(req.params.id);
  res.json(await service.getQr(req.user!.orgId, id));
});

// Reset a member's password.
membersRouter.post("/:id/password", async (req, res) => {
  const id = z.coerce.number().int().positive().parse(req.params.id);
  const { password } = resetPasswordSchema.parse(req.body);
  await service.resetPassword(req.user!.orgId, id, password);
  res.json({ ok: true });
});

// Set a person's timing; send null for a value to make them use the organization's again.
membersRouter.patch("/:id/timing", async (req, res) => {
  const id = z.coerce.number().int().positive().parse(req.params.id);
  const input = timingSchema.parse(req.body);
  res.json({ member: await service.setTiming(req.user!.orgId, id, input) });
});
