// requireAuth: put it before a route to make sure the caller is logged in.
// It reads the JWT from the httpOnly cookie, then loads the user from the DB
// (so a deactivated user or changed role takes effect immediately).
import type { RequestHandler } from "express";
import type { Device } from "@prisma/client";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";
import { AppError } from "../lib/errors.js";

export const COOKIE_NAME = "token";

export type AuthUser = { id: number; orgId: number; name: string; role: "ADMIN" | "MANAGER" | "MEMBER" };

// Tell TypeScript that req.user (after requireAuth) and req.device (after a device key check) exist.
declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      device?: Device;
    }
  }
}

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) throw new AppError(401, "Not logged in");

  let payload: { userId: number };
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET!) as unknown as { userId: number };
  } catch {
    throw new AppError(401, "Session expired, please log in again");
  }

  const user = await prisma.user.findUnique({ where: { id: payload.userId } });
  if (!user || !user.active) throw new AppError(401, "Not logged in");

  // role and orgId always come from the database, never from the client
  req.user = { id: user.id, orgId: user.orgId, name: user.name, role: user.role };
  next();
};
