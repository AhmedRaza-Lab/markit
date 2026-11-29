// Kiosks and scanners do not log in: they send their own key (body `deviceKey` or header `x-device-key`).
// deviceAuth sets req.device. staffOrDevice accepts either a device key or a logged-in admin / teacher.
import type { Request, RequestHandler } from "express";
import { deviceFromKey } from "../lib/deviceKey.js";
import { AppError } from "../lib/errors.js";
import { requireAuth } from "./auth.js";

const keyOf = (req: Request) => {
  const key = req.body?.deviceKey ?? req.headers["x-device-key"];
  return typeof key === "string" && key ? key : undefined;
};

export const deviceAuth: RequestHandler = async (req, _res, next) => {
  const key = keyOf(req);
  const device = key ? await deviceFromKey(key) : null;
  if (!device) throw new AppError(401, "Device key not accepted.");
  req.device = device;
  next();
};

export const staffOrDevice: RequestHandler = async (req, res, next) => {
  if (keyOf(req)) return deviceAuth(req, res, next);
  await requireAuth(req, res, () => {
    if (req.user!.role === "MEMBER") throw new AppError(403, "You are not allowed to do this");
    next();
  });
};
