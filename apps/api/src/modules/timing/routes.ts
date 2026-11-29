// Timing rules: the saved values of one level (organization, department, class), what that level inherits,
// and the effective result for a class / session / person (with where each value came from).
import { Router } from "express";
import { z } from "zod";
import { requireAuth, type AuthUser } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { mustManage } from "../../lib/access.js";
import { audit, userActor } from "../../lib/audit.js";
import { AppError } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { TIMING_KEYS } from "../../lib/timing.js";
import { columnsOf, describeTiming, fieldsOf, loadTiming } from "../../lib/timingLayers.js";
import { id, optId, parseTiming } from "../../lib/validate.js";

export const timingRouter = Router();
timingRouter.use(requireAuth, requireRole("ADMIN", "MANAGER"));

const scopeParams = z.object({ type: z.enum(["ORG", "DEPARTMENT", "GROUP"]), id });

// Check the caller may use this level and return its real id and a readable name.
// For ORG the id in the URL is ignored: it is always the caller's own organization.
async function scope(user: AuthUser, raw: unknown) {
  const { type, id: scopeId } = scopeParams.parse(raw);
  if (type === "GROUP") {
    const group = await mustManage(user, scopeId);
    return { type, scopeId, name: group.name };
  }
  if (user.role !== "ADMIN") throw new AppError(403, "Only an admin can change this level.");
  if (type === "ORG") return { type, scopeId: user.orgId, name: "Organization default" };
  const department = await prisma.department.findFirst({ where: { id: scopeId, orgId: user.orgId } });
  if (!department) throw new AppError(404, "Department not found");
  return { type, scopeId, name: department.name };
}

timingRouter.get("/effective", async (req, res) => {
  const q = z.object({ groupId: id, sessionId: optId, userId: optId, exclude: z.string().max(80).default("") }).parse(req.query);
  await mustManage(req.user!, q.groupId);
  const t = await loadTiming(req.user!.orgId);
  const session = q.sessionId ? await prisma.session.findFirst({ where: { id: q.sessionId, groupId: q.groupId } }) : null;
  res.json(t.effective(q.groupId, session ?? undefined, q.userId, q.exclude.split(",").filter(Boolean)));
});

// What applies from the levels ABOVE one level (shown as the "Inherit" value in the editor)
timingRouter.get("/inherited/:type/:id", async (req, res) => {
  const s = await scope(req.user!, req.params);
  const t = await loadTiming(req.user!.orgId);
  if (s.type === "ORG") return res.json(t.effective(undefined, undefined, undefined, ["ORG"]));
  if (s.type === "DEPARTMENT") return res.json(t.effective());
  res.json(t.effective(s.scopeId, undefined, undefined, ["GROUP"]));
});

timingRouter.get("/policies/:type/:id", async (req, res) => {
  const s = await scope(req.user!, req.params);
  const row = await prisma.timingPolicy.findFirst({ where: { orgId: req.user!.orgId, scopeType: s.type, scopeId: s.scopeId, groupId: 0 } });
  res.json({ scopeType: s.type, scopeId: Number(req.params.id), fields: fieldsOf(row) });
});

timingRouter.put("/policies/:type/:id", async (req, res) => {
  const user = req.user!;
  const s = await scope(user, req.params);
  const fields = parseTiming(req.body);
  if (s.type === "ORG") {
    const missing = TIMING_KEYS.filter((k) => fields[k] === undefined);
    if (missing.length) throw new AppError(400, "Check the timing.", Object.fromEntries(missing.map((k) => [k, "Set a value for the organization default."])));
  }
  const where = { scopeType: s.type, scopeId: s.scopeId, groupId: 0 };
  await prisma.$transaction(async (tx) => {
    const before = fieldsOf(await tx.timingPolicy.findFirst({ where }));
    await tx.timingPolicy.upsert({
      where: { scopeType_scopeId_groupId: where },
      update: columnsOf(fields),
      create: { orgId: user.orgId, ...where, ...columnsOf(fields) },
    });
    await audit(tx, userActor(user), { action: "TIMING_CHANGE", target: s.name, before: describeTiming(before), after: describeTiming(fields) });
  });
  res.json({ scopeType: s.type, scopeId: Number(req.params.id), fields });
});
