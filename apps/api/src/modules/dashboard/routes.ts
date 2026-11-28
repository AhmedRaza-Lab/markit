// GET /api/dashboard/today: any logged-in user; the service decides what each role may see.
import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import * as service from "./service.js";

export const dashboardRouter = Router();

dashboardRouter.use(requireAuth);

dashboardRouter.get("/today", async (req, res) => {
  res.json(await service.today(req.user!));
});
