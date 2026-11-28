// requireRole("ADMIN", "MANAGER"): only let these roles through.
// Always put it AFTER requireAuth, because it reads req.user (set by requireAuth from the database).
import type { RequestHandler } from "express";
import { AppError } from "../lib/errors.js";
import type { AuthUser } from "./auth.js";

export const requireRole =
  (...allowed: AuthUser["role"][]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user || !allowed.includes(req.user.role)) throw new AppError(403, "You are not allowed to do this");
    next();
  };
