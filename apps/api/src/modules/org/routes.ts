// Settings → Organization (GET/PATCH /org) and Settings → Departments (/departments).
// orgId always comes from req.user, never from the client.
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { audit, userActor } from "../../lib/audit.js";
import { AppError } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { id } from "../../lib/validate.js";

const ZONES = ["Asia/Karachi", "Asia/Dubai", "Asia/Riyadh", "Europe/London", "America/New_York", "UTC"] as const;
const orgSelect = { id: true, name: true, type: true, timezone: true } as const;

export const orgRouter = Router();
orgRouter.use(requireAuth, requireRole("ADMIN"));

orgRouter.get("/", async (req, res) => {
  res.json(await prisma.organization.findUniqueOrThrow({ where: { id: req.user!.orgId }, select: orgSelect }));
});

orgRouter.patch("/", async (req, res) => {
  const input = z
    .object({
      name: z.string().trim().min(2, "Enter the organization name (2+ characters).").max(100).optional(),
      timezone: z.enum(ZONES, { error: "Pick a time zone from the list." }).optional(),
    })
    .parse(req.body);
  const org = await prisma.$transaction(async (tx) => {
    const updated = await tx.organization.update({ where: { id: req.user!.orgId }, data: input, select: orgSelect });
    await audit(tx, userActor(req.user!), { action: "TIMING_CHANGE", target: "Organization", after: `Details changed: ${updated.name}, ${updated.timezone}` });
    return updated;
  });
  res.json(org);
});

export const departmentsRouter = Router();
departmentsRouter.use(requireAuth, requireRole("ADMIN", "MANAGER"));

async function views(orgId: number, departmentId?: number) {
  const rows = await prisma.department.findMany({
    where: { orgId, id: departmentId },
    include: { _count: { select: { groups: { where: { archivedAt: null } } } } },
    orderBy: { name: "asc" },
  });
  return rows.map((d) => ({ id: d.id, name: d.name, classCount: d._count.groups, archived: d.archivedAt !== null }));
}

async function assertNameFree(orgId: number, name: string, exceptId?: number) {
  const same = await prisma.department.findFirst({ where: { orgId, name, ...(exceptId ? { id: { not: exceptId } } : {}) } });
  if (same) throw new AppError(409, "Duplicate", { name: `There's already a department called ${name}.` });
}

const name = z.string().trim().min(2, "Enter a department name (2+ characters).").max(80);

departmentsRouter.get("/", async (req, res) => {
  res.json(await views(req.user!.orgId));
});

departmentsRouter.post("/", requireRole("ADMIN"), async (req, res) => {
  const input = z.object({ name }).parse(req.body);
  await assertNameFree(req.user!.orgId, input.name);
  const created = await prisma.department.create({ data: { orgId: req.user!.orgId, name: input.name } });
  res.status(201).json((await views(req.user!.orgId, created.id))[0]);
});

departmentsRouter.patch("/:id", requireRole("ADMIN"), async (req, res) => {
  const departmentId = id.parse(req.params.id);
  const input = z.object({ name: name.optional(), archived: z.boolean().optional() }).parse(req.body);
  if (!(await prisma.department.findFirst({ where: { id: departmentId, orgId: req.user!.orgId } }))) throw new AppError(404, "Department not found");
  if (input.name) await assertNameFree(req.user!.orgId, input.name, departmentId);
  await prisma.department.update({
    where: { id: departmentId },
    data: { name: input.name, archivedAt: input.archived === undefined ? undefined : input.archived ? new Date() : null },
  });
  res.json((await views(req.user!.orgId, departmentId))[0]);
});
