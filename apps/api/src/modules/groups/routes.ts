// URLs for groups (classes / teams). Admin only. orgId always comes from req.user.
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { createGroupSchema, updateGroupSchema } from "./schema.js";
import * as service from "./service.js";

export const groupsRouter = Router();

groupsRouter.use(requireAuth, requireRole("ADMIN"));

const idParam = (value: unknown) => z.coerce.number().int().positive().parse(value);

groupsRouter.get("/", async (req, res) => {
  res.json({ groups: await service.listGroups(req.user!.orgId) });
});

groupsRouter.post("/", async (req, res) => {
  const input = createGroupSchema.parse(req.body);
  res.status(201).json({ group: await service.createGroup(req.user!.orgId, input) });
});

groupsRouter.patch("/:id", async (req, res) => {
  const input = updateGroupSchema.parse(req.body);
  res.json({ group: await service.updateGroup(req.user!.orgId, idParam(req.params.id), input) });
});

groupsRouter.delete("/:id", async (req, res) => {
  await service.deleteGroup(req.user!.orgId, idParam(req.params.id));
  res.json({ ok: true });
});
