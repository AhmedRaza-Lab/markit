// The URLs for auth. Each route: validate body (Zod) -> call service -> send response.
import { Router, type Response } from "express";
import { COOKIE_NAME, requireAuth } from "../../middleware/auth.js";
import { limiter } from "../../middleware/rateLimit.js";
import { loginSchema } from "./schema.js";
import * as service from "./service.js";

export const authRouter = Router();

// 5 wrong passwords per minute from one address, then wait
const failedLogins = limiter(5, 60_000, "Too many tries. Wait a minute and try again.");

// Put the JWT in an httpOnly cookie: JavaScript in the browser can't read it, so it's safer.
function setLoginCookie(res: Response, userId: number) {
  res.cookie(COOKIE_NAME, service.createToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production", // https only when deployed
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });
}

authRouter.post("/login", async (req, res) => {
  const input = loginSchema.parse(req.body);
  const from = req.ip ?? "?";
  failedLogins.check(from);
  const user = await service.login(input).catch((e) => {
    failedLogins.hit(from);
    throw e;
  });
  setLoginCookie(res, user.id);
  res.json({ user });
});

authRouter.post("/logout", (_req, res) => {
  res.clearCookie(COOKIE_NAME);
  res.json({ ok: true });
});

authRouter.get("/me", requireAuth, async (req, res) => {
  res.json({ user: await service.getUser(req.user!.id) });
});
