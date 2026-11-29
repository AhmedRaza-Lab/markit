// Teachers (role MANAGER; shown as "Teachers" or "Managers"). GET /teachers fills pickers;
// /teachers/list, POST and PATCH power the admin's Teachers page.
import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { audit, userActor } from "../../lib/audit.js";
import { ensureCredential } from "../../lib/credential.js";
import { AppError } from "../../lib/errors.js";
import { addToClass, assertGroupsInOrg, assertLoginFree, setClasses } from "../../lib/people.js";
import { prisma } from "../../lib/prisma.js";
import { ref } from "../../lib/sessionView.js";
import { email, id, ids, pageFields, paginate, password, search } from "../../lib/validate.js";

export const teachersRouter = Router();
teachersRouter.use(requireAuth);

teachersRouter.get("/", requireRole("ADMIN", "MANAGER"), async (req, res) => {
  const rows = await prisma.user.findMany({ where: { orgId: req.user!.orgId, role: "MANAGER", active: true }, orderBy: { name: "asc" } });
  res.json(rows.map(ref));
});

const include = { enrollments: { where: { role: "MANAGER" as const, active: true, group: { archivedAt: null } }, include: { group: { select: { id: true, name: true } } } } };
type Row = Awaited<ReturnType<typeof load>>;
function load(userId: number) {
  return prisma.user.findUniqueOrThrow({ where: { id: userId }, include });
}
const view = (u: Row) => ({
  id: u.id,
  name: u.name,
  code: u.code ?? undefined,
  email: u.email ?? undefined,
  active: u.active,
  classes: u.enrollments.map((e) => e.group),
});

teachersRouter.get("/list", requireRole("ADMIN"), async (req, res) => {
  const q = z.object({ search, status: z.enum(["ACTIVE", "INACTIVE"]).optional(), ...pageFields }).parse(req.query);
  const rows = await prisma.user.findMany({
    where: {
      orgId: req.user!.orgId,
      role: "MANAGER",
      active: q.status ? q.status === "ACTIVE" : undefined,
      ...(q.search ? { OR: [{ name: { contains: q.search } }, { code: { contains: q.search } }, { email: { contains: q.search } }] } : {}),
    },
    include,
    orderBy: { name: "asc" },
  });
  res.json(paginate(rows.map(view), q));
});

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const fields = {
  name: z.string().trim().min(2, "Enter a full name (2+ characters).").max(100),
  email: z.preprocess(blank, email.nullable().optional()),
  code: z.preprocess(blank, z.string().trim().max(40).nullable().optional()),
  classIds: ids,
};

teachersRouter.post("/", requireRole("ADMIN"), async (req, res) => {
  const orgId = req.user!.orgId;
  const input = z.object({ ...fields, password, classIds: ids.default([]) }).parse(req.body);
  if (!input.email && !input.code) throw new AppError(400, "Check the highlighted fields.", { email: "Enter an email or an ID code." });
  await assertLoginFree(orgId, input.email, input.code);
  await assertGroupsInOrg(orgId, input.classIds);
  const passwordHash = await bcrypt.hash(input.password, 10);
  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({ data: { orgId, name: input.name, email: input.email, code: input.code, role: "MANAGER", passwordHash } });
    for (const groupId of input.classIds) await addToClass(tx, user.id, groupId, "MANAGER");
    await ensureCredential(tx, orgId, user.id);
    return user;
  });
  res.status(201).json(view(await load(created.id)));
});

teachersRouter.patch("/:id", requireRole("ADMIN"), async (req, res) => {
  const orgId = req.user!.orgId;
  const userId = id.parse(req.params.id);
  const input = z.object(fields).partial().extend({ active: z.boolean().optional() }).parse(req.body);
  const user = await prisma.user.findFirst({ where: { id: userId, orgId, role: "MANAGER" } });
  if (!user) throw new AppError(404, "Teacher not found");
  const nextEmail = input.email === undefined ? user.email : input.email;
  const nextCode = input.code === undefined ? user.code : input.code;
  if (!nextEmail && !nextCode) throw new AppError(400, "Check the highlighted fields.", { email: "Enter an email or an ID code." });
  await assertLoginFree(orgId, input.email, input.code, userId);
  if (input.classIds) await assertGroupsInOrg(orgId, input.classIds);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { name: input.name, email: input.email, code: input.code, active: input.active } });
    if (input.classIds) {
      await setClasses(tx, userId, input.classIds, "MANAGER");
      await audit(tx, userActor(req.user!), { action: "ENROLLMENT_CHANGE", target: input.name ?? user.name, after: `Teaches ${input.classIds.length} classes` });
    }
  });
  res.json(view(await load(userId)));
});
