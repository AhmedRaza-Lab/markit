// URLs for leave requests. MEMBER and MANAGER apply; ADMIN / MANAGER review (the service limits a manager to their own classes).
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { AppError } from "../../lib/errors.js";
import { applyLeaveSchema, listLeavesSchema } from "./schema.js";
import * as service from "./service.js";

export const leavesRouter = Router();

leavesRouter.use(requireAuth);

const idParam = (value: unknown) => z.coerce.number().int().positive().parse(value);

leavesRouter.post("/", requireRole("MEMBER", "MANAGER"), async (req, res) => {
  const input = applyLeaveSchema.parse(req.body);
  res.status(201).json({ leave: await service.apply(req.user!, input) });
});

// ?mine=1 -> my own requests. Otherwise the review list (admin / manager), optional ?status=
leavesRouter.get("/", async (req, res) => {
  const { mine, status } = listLeavesSchema.parse(req.query);
  if (mine === "1") return res.json({ leaves: await service.listMine(req.user!) });
  if (req.user!.role === "MEMBER") throw new AppError(403, "You are not allowed to do this");
  res.json({ leaves: await service.listForReview(req.user!, status) });
});

// Number for the sidebar badge
leavesRouter.get("/pending-count", requireRole("ADMIN", "MANAGER"), async (req, res) => {
  res.json({ count: await service.pendingCount(req.user!) });
});

leavesRouter.post("/:id/approve", requireRole("ADMIN", "MANAGER"), async (req, res) => {
  res.json({ leave: await service.review(req.user!, idParam(req.params.id), "APPROVED") });
});

leavesRouter.post("/:id/reject", requireRole("ADMIN", "MANAGER"), async (req, res) => {
  res.json({ leave: await service.review(req.user!, idParam(req.params.id), "REJECTED") });
});

// Undo my approve / reject from the last 10 minutes (back to PENDING)
leavesRouter.post("/:id/undo", requireRole("ADMIN", "MANAGER"), async (req, res) => {
  res.json({ leave: await service.undoReview(req.user!, idParam(req.params.id)) });
});
