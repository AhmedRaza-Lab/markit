// Students: the admin's list, add / edit, bulk actions, and one student's records.
// A teacher sees the students of their own classes, and may search all students by name or ID to add them (/pick).
import bcrypt from "bcryptjs";
import type { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { requireAuth, type AuthUser } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { myGroupIds } from "../../lib/access.js";
import { audit, userActor } from "../../lib/audit.js";
import { ensureCredential, reissueCredential } from "../../lib/credential.js";
import { AppError } from "../../lib/errors.js";
import { addToClass, assertGroupsInOrg, assertLoginFree, setClasses, setPersonTiming } from "../../lib/people.js";
import { prisma } from "../../lib/prisma.js";
import { PERSON_KEYS, type TimingFields } from "../../lib/timing.js";
import { describeTiming } from "../../lib/timingLayers.js";
import { email, id, ids, optDate, optId, pageFields, paginate, parseTiming, search, timingSchema } from "../../lib/validate.js";
import { recordsOfStudent, studentView, studentViews } from "./service.js";

export const studentsRouter = Router();
studentsRouter.use(requireAuth, requireRole("ADMIN", "MANAGER"));

// A teacher only sees students enrolled in classes they teach
async function visible(user: AuthUser): Promise<Prisma.UserWhereInput> {
  const base: Prisma.UserWhereInput = { orgId: user.orgId, role: "MEMBER" };
  if (user.role === "ADMIN") return base;
  return { ...base, enrollments: { some: { role: "MEMBER", active: true, groupId: { in: await myGroupIds(user) } } } };
}

// Search box for "Add students" on a class page. A teacher may find ANY active student of the organization here
// (only name and ID are shown), so they can add someone who is not in their classes yet. The admin sees the same.
studentsRouter.get("/pick", async (req, res) => {
  const q = z.object({ search: z.string().trim().min(2, "Type at least 2 letters.").max(60) }).parse(req.query);
  const users = await prisma.user.findMany({
    where: { orgId: req.user!.orgId, role: "MEMBER", active: true, OR: [{ name: { contains: q.search } }, { code: { contains: q.search } }] },
    select: { id: true, name: true, code: true },
    orderBy: { name: "asc" },
    take: 20,
  });
  res.json(users.map((u) => ({ id: u.id, name: u.name, code: u.code ?? undefined })));
});

studentsRouter.get("/", async (req, res) => {
  const q = z
    .object({
      search,
      classId: optId,
      departmentId: optId,
      status: z.preprocess((v) => v || undefined, z.enum(["ACTIVE", "INACTIVE"]).optional()),
      card: z.preprocess((v) => v || undefined, z.literal("REISSUED").optional()),
      customTiming: z.string().optional(),
      below75: z.string().optional(),
      sort: z.string().regex(/^(name|code|rate|lastSeen)(:(asc|desc))?$/).default("name:asc"),
      ...pageFields,
    })
    .parse(req.query);
  const and: Prisma.UserWhereInput[] = [await visible(req.user!)];
  if (q.search) and.push({ OR: [{ name: { contains: q.search } }, { code: { contains: q.search } }, { email: { contains: q.search } }] });
  if (q.classId) and.push({ enrollments: { some: { groupId: q.classId, role: "MEMBER", active: true } } });
  if (q.departmentId) and.push({ enrollments: { some: { role: "MEMBER", active: true, group: { departmentId: q.departmentId } } } });
  if (q.status) and.push({ active: q.status === "ACTIVE" });
  if (q.card) and.push({ credentials: { some: { version: { gt: 1 }, revokedAt: null } } });
  const [key, dir] = q.sort.split(":");

  // Fast path: sorting by name or ID with no rate / timing filter -> the database picks the page,
  // and only those 25 people get their classes and rate worked out (not the whole school).
  if ((key === "name" || key === "code") && q.customTiming !== "1" && q.below75 !== "1") {
    const order = dir === "desc" ? ("desc" as const) : ("asc" as const);
    const [total, users] = await Promise.all([
      prisma.user.count({ where: { AND: and } }),
      prisma.user.findMany({ where: { AND: and }, orderBy: [{ [key]: order }, { id: order }], skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
    ]);
    res.json({ items: await studentViews(req.user!.orgId, users), page: q.page, pageSize: q.pageSize, total });
    return;
  }

  const users = await prisma.user.findMany({ where: { AND: and }, orderBy: { name: "asc" } });
  let list = await studentViews(req.user!.orgId, users);
  if (q.customTiming === "1") list = list.filter((s) => s.hasCustomTiming);
  if (q.below75 === "1") list = list.filter((s) => s.rate !== null && s.rate < 75);
  const sign = dir === "desc" ? -1 : 1;
  list.sort((a, b) =>
    key === "code" ? (a.code ?? "").localeCompare(b.code ?? "") * sign
    : key === "rate" ? ((a.rate ?? -1) - (b.rate ?? -1)) * sign
    : key === "lastSeen" ? (a.lastCheckInAt ?? "").localeCompare(b.lastCheckInAt ?? "") * sign
    : a.name.localeCompare(b.name) * sign,
  );
  res.json(paginate(list, q));
});

const optionalEmail = z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), email.nullable().optional());
const studentSchema = z.object({
  name: z.string({ error: "Enter a full name (2+ characters)." }).trim().min(2, "Enter a full name (2+ characters).").max(100),
  code: z.string({ error: "Enter the roll number or ID." }).trim().min(1, "Enter the roll number or ID.").max(40),
  email: optionalEmail,
  classIds: ids,
  active: z.boolean().optional(),
  custom: timingSchema.nullable().optional(), // null = remove their own timing; {} = leave it as it is
});

function personFields(custom: unknown): TimingFields {
  const all = parseTiming(custom);
  return Object.fromEntries(Object.entries(all).filter(([k]) => (PERSON_KEYS as string[]).includes(k)));
}

studentsRouter.post("/", requireRole("ADMIN"), async (req, res) => {
  const user = req.user!;
  const input = studentSchema.extend({ classIds: ids.default([]), password: z.string().max(100).optional() }).parse(req.body);
  const custom = input.custom ? personFields(input.custom) : null;
  // empty password = the ID is the first password
  const password = input.password || input.code;
  if (password.length < 6) {
    throw new AppError(400, "Check the highlighted fields.", { password: input.password ? "At least 6 characters." : "The ID is shorter than 6 characters, so type a password." });
  }
  await assertLoginFree(user.orgId, input.email, input.code);
  await assertGroupsInOrg(user.orgId, input.classIds);
  const passwordHash = await bcrypt.hash(password, 10);
  const created = await prisma.$transaction(async (tx) => {
    const student = await tx.user.create({
      data: { orgId: user.orgId, role: "MEMBER", name: input.name, code: input.code, email: input.email, active: input.active, passwordHash },
    });
    for (const groupId of input.classIds) await addToClass(tx, student.id, groupId, "MEMBER");
    if (custom) await setPersonTiming(tx, user.orgId, student.id, custom);
    await ensureCredential(tx, user.orgId, student.id);
    return student;
  });
  res.status(201).json(await studentView(user.orgId, created));
});

async function findStudent(orgId: number, userId: number) {
  const student = await prisma.user.findFirst({ where: { id: userId, orgId, role: "MEMBER" } });
  if (!student) throw new AppError(404, "Student not found");
  return student;
}

studentsRouter.patch("/:id", requireRole("ADMIN"), async (req, res) => {
  const user = req.user!;
  const student = await findStudent(user.orgId, id.parse(req.params.id));
  const input = studentSchema.partial().parse(req.body);
  const custom = input.custom && Object.keys(input.custom).length ? personFields(input.custom) : null;
  await assertLoginFree(user.orgId, input.email, input.code, student.id);
  if (input.classIds) await assertGroupsInOrg(user.orgId, input.classIds);
  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.user.update({ where: { id: student.id }, data: { name: input.name, code: input.code, email: input.email, active: input.active } });
    if (input.classIds) {
      const before = await tx.enrollment.findMany({ where: { userId: student.id, role: "MEMBER", active: true } });
      await setClasses(tx, student.id, input.classIds, "MEMBER");
      const same = before.length === input.classIds.length && before.every((e) => input.classIds!.includes(e.groupId));
      if (!same) await audit(tx, userActor(user), { action: "ENROLLMENT_CHANGE", target: saved.name, after: `In ${input.classIds.length} classes` });
    }
    if (input.custom === null || custom) {
      await setPersonTiming(tx, user.orgId, student.id, custom);
      await audit(tx, userActor(user), { action: "TIMING_CHANGE", target: saved.name, after: custom ? describeTiming(custom) : "Cleared" });
    }
    return saved;
  });
  res.json(await studentView(user.orgId, updated));
});

studentsRouter.post("/bulk", requireRole("ADMIN"), async (req, res) => {
  const user = req.user!;
  const input = z.object({ ids, action: z.enum(["ACTIVATE", "DEACTIVATE", "ASSIGN", "UNASSIGN", "REISSUE"]), classId: z.number().int().positive().optional() }).parse(req.body);
  const needsClass = input.action === "ASSIGN" || input.action === "UNASSIGN";
  const group = input.classId ? await prisma.group.findFirst({ where: { id: input.classId, orgId: user.orgId } }) : null;
  if (needsClass && !group) throw new AppError(404, "Class not found");
  const students = await prisma.user.findMany({ where: { orgId: user.orgId, role: "MEMBER", id: { in: input.ids } } });
  const studentIds = students.map((s) => s.id);

  await prisma.$transaction(
    async (tx) => {
      if (input.action === "ACTIVATE" || input.action === "DEACTIVATE") {
        await tx.user.updateMany({ where: { id: { in: studentIds } }, data: { active: input.action === "ACTIVATE" } });
      }
      if (input.action === "ASSIGN") for (const userId of studentIds) await addToClass(tx, userId, group!.id, "MEMBER");
      if (input.action === "UNASSIGN") await tx.enrollment.updateMany({ where: { groupId: group!.id, role: "MEMBER", userId: { in: studentIds } }, data: { active: false } });
      if (needsClass) await audit(tx, userActor(user), { action: "ENROLLMENT_CHANGE", target: group!.name, after: `${input.action === "ASSIGN" ? "+" : "−"}${studentIds.length}` });
      if (input.action === "REISSUE") {
        for (const s of students) {
          const card = await reissueCredential(tx, user.orgId, s.id);
          await audit(tx, userActor(user), { action: "CARD_REISSUE", target: s.name, before: `Card v${card.version - 1}`, after: `Card v${card.version}`, reason: "Reissued by admin" });
        }
      }
    },
    { timeout: 60_000 },
  );
  res.json({ changed: students.length });
});

// One student's marked records (report drawer). A teacher sees only the classes they share.
studentsRouter.get("/:id/records", async (req, res) => {
  const user = req.user!;
  const q = z.object({ from: optDate, to: optDate }).parse(req.query);
  const student = await findStudent(user.orgId, id.parse(req.params.id));
  let groupIds: number[] | undefined;
  if (user.role !== "ADMIN") {
    groupIds = await myGroupIds(user);
    const shared = await prisma.enrollment.count({ where: { userId: student.id, role: "MEMBER", active: true, groupId: { in: groupIds } } });
    if (!shared) throw new AppError(403, "This student is not in your classes.");
  }
  res.json(await recordsOfStudent(user.orgId, student.id, q.from, q.to, groupIds));
});
