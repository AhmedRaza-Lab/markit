// URLs for checking in. scan + code need a logged-in MEMBER; the kiosk uses a shared key instead of a login.
import { timingSafeEqual } from "node:crypto";
import { Router, type RequestHandler } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { AppError } from "../../lib/errors.js";
import { codeSchema, kioskSchema, scanSchema } from "./schema.js";
import * as service from "./service.js";

export const checkinsRouter = Router();

checkinsRouter.post("/scan", requireAuth, requireRole("MEMBER"), async (req, res) => {
  const { token } = scanSchema.parse(req.body);
  res.json({ checkin: await service.scan(req.user!.id, token) });
});

checkinsRouter.post("/code", requireAuth, requireRole("MEMBER"), async (req, res) => {
  const { classCode } = codeSchema.parse(req.body);
  res.json({ checkin: await service.byCode(req.user!.id, classCode) });
});

// The gate computer sends the secret KIOSK_KEY (from .env) in the `x-kiosk-key` header.
const requireKioskKey: RequestHandler = (req, _res, next) => {
  const expected = process.env.KIOSK_KEY;
  if (!expected) throw new AppError(503, "Kiosk is not set up (KIOSK_KEY missing in .env)");
  const given = Buffer.from(String(req.header("x-kiosk-key") ?? ""));
  const want = Buffer.from(expected);
  if (given.length !== want.length || !timingSafeEqual(given, want)) throw new AppError(401, "Wrong kiosk key");
  next();
};

checkinsRouter.post("/kiosk", requireKioskKey, async (req, res) => {
  const { code } = kioskSchema.parse(req.body);
  res.json({ checkin: await service.kiosk(code) });
});
