// Reports: monthly register as JSON and as an Excel file. ADMIN, or MANAGER for their own classes.
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { monthSchema } from "../../lib/stats.js";
import * as service from "./service.js";

export const reportsRouter = Router();

reportsRouter.use(requireAuth, requireRole("ADMIN", "MANAGER"));

const querySchema = z.object({ groupId: z.coerce.number().int().positive(), month: monthSchema });

reportsRouter.get("/register", async (req, res) => {
  const { groupId, month } = querySchema.parse(req.query);
  res.json(await service.register(req.user!, groupId, month));
});

reportsRouter.get("/register.xlsx", async (req, res) => {
  const { groupId, month } = querySchema.parse(req.query);
  const file = await service.registerXlsx(req.user!, groupId, month);
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="${file.name}"`);
  res.send(Buffer.from(file.buffer as ArrayBuffer));
});
