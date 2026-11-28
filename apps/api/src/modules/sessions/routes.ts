// URLs for sessions. ADMIN and MANAGER only; the service checks which classes a manager may control.
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { onSessionChange } from "../../lib/live.js";
import { listSessionsSchema, manualSchema, startSessionSchema } from "./schema.js";
import * as service from "./service.js";

export const sessionsRouter = Router();

sessionsRouter.use(requireAuth, requireRole("ADMIN", "MANAGER"));

const idParam = (value: unknown) => z.coerce.number().int().positive().parse(value);

sessionsRouter.get("/", async (req, res) => {
  res.json({ sessions: await service.listSessions(req.user!, listSessionsSchema.parse(req.query)) });
});

// Classes this person may start a session for
sessionsRouter.get("/groups", async (req, res) => {
  res.json({ groups: await service.myGroups(req.user!) });
});

// One session with every member and their result (also used for ended sessions, to fix a status)
sessionsRouter.get("/:id", async (req, res) => {
  res.json(await service.getSnapshot(req.user!, idParam(req.params.id)));
});

sessionsRouter.post("/", async (req, res) => {
  const { groupId } = startSessionSchema.parse(req.body);
  res.status(201).json({ session: await service.startSession(req.user!, groupId) });
});

sessionsRouter.post("/:id/end", async (req, res) => {
  res.json({ session: await service.endSession(req.user!, idParam(req.params.id)) });
});

// Current rotating QR. The page calls this again when secondsLeft runs out.
sessionsRouter.get("/:id/qr", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json(await service.getSessionQr(req.user!, idParam(req.params.id)));
});

// Live list as Server-Sent Events: the browser keeps this request open and we push a fresh
// snapshot every time someone checks in (see lib/live.ts).
sessionsRouter.get("/:id/live", async (req, res) => {
  const id = idParam(req.params.id);
  const caller = req.user!;
  await service.getSnapshot(caller, id); // throws 404/403 before we open the stream

  res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" });
  res.flushHeaders();

  const send = async () => {
    try {
      res.write(`data: ${JSON.stringify(await service.getSnapshot(caller, id))}\n\n`);
    } catch {
      /* stream closed or session gone: ignore */
    }
  };
  await send(); // first snapshot right away
  const stop = onSessionChange(id, send);
  const beat = setInterval(() => res.write(": keep-alive\n\n"), 25_000); // stops proxies from closing an idle stream

  req.on("close", () => {
    stop();
    clearInterval(beat);
  });
});

sessionsRouter.post("/:id/manual", async (req, res) => {
  const { userId, status } = manualSchema.parse(req.body);
  await service.setManual(req.user!, idParam(req.params.id), userId, status);
  res.json({ ok: true });
});
