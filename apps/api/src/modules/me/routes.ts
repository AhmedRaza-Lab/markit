// GET /api/me/attendance?month=2026-11 : the logged-in person's own attendance.
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { monthSchema } from "../../lib/stats.js";
import { getUserMonth } from "./service.js";

export const meRouter = Router();

meRouter.use(requireAuth);

meRouter.get("/attendance", async (req, res) => {
  const { month } = z.object({ month: monthSchema }).parse(req.query);
  res.json(await getUserMonth(req.user!.id, month)); // the id comes from the login, never from the client
});

