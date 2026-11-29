// POST /scans (staff or device key) and POST /kiosk/undo (device key). At most 10 scans per second per caller.
import { Router } from "express";
import { z } from "zod";
import { deviceAuth, staffOrDevice } from "../../middleware/deviceAuth.js";
import { limiter } from "../../middleware/rateLimit.js";
import * as service from "./service.js";
import { undo } from "./undo.js";

const scans = limiter(10, 1000, "Too many scans at once. Wait a second.");

export const scansRouter = Router();
scansRouter.post("/", staffOrDevice, async (req, res) => {
  const who = req.device ? `d${req.device.id}` : `u${req.user!.id}`;
  scans.check(who);
  scans.hit(who);
  const input = service.scanSchema.parse(req.body);
  res.json(await service.scan({ orgId: req.device?.orgId ?? req.user!.orgId, user: req.user, device: req.device }, input));
});

export const kioskRouter = Router();
kioskRouter.post("/undo", deviceAuth, async (req, res) => {
  const input = z.object({ scanEventId: z.number().int().positive(), undoToken: z.string().min(1).max(60) }).parse(req.body);
  res.json(await undo(req.device!, input.scanEventId, input.undoToken));
});
