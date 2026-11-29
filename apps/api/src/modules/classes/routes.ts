// Classes: list, create, edit, archive, who is enrolled, weekly schedule, sessions and per-student timings.
// A teacher only reaches the classes they teach (mustManage).
import { Router } from "express";
import { z } from "zod";
import { requireAuth, type AuthUser } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { canManageGroup, mustManage, myGroupIds } from "../../lib/access.js";
import { audit, userActor } from "../../lib/audit.js";
import { AppError } from "../../lib/errors.js";
import { dbDate, monthStartOf, todayIn } from "../../lib/localTime.js";
import { addToClass, setPersonTiming } from "../../lib/people.js";
import { prisma } from "../../lib/prisma.js";
import { countStatuses, rate } from "../../lib/rate.js";
import { ensureToday } from "../../lib/sessions.js";
import { ref, sessionViews } from "../../lib/sessionView.js";
import { PERSON_KEYS } from "../../lib/timing.js";
import { describeTiming, fieldsOf } from "../../lib/timingLayers.js";
import { id, ids, optId, pageFields, paginate, parseTiming, search } from "../../lib/validate.js";
import { listSlots, saveSlots, scheduleSchema } from "./schedule.js";
import { classView, classViews, DEFAULT_RULES, rulesOf } from "./service.js";

export const classesRouter = Router();
classesRouter.use(requireAuth, requireRole("ADMIN", "MANAGER"));

classesRouter.get("/", async (req, res) => {
  const q = z
    .object({
      search,
      departmentId: optId,
      teacherId: optId,
      status: z.enum(["ACTIVE", "ARCHIVED", "ALL"]).default("ACTIVE"),
      attention: z.string().optional(),
      sort: z.string().regex(/^(name|students|rate)(:(asc|desc))?$/).default("name:asc"),
      ...pageFields,
    })
    .parse(req.query);
  const user = req.user!;
  const mine = await myGroupIds(user);
  await ensureToday(user.orgId, mine);
  const groups = await prisma.group.findMany({
    where: {
      id: { in: mine },
      departmentId: q.departmentId,
      ...(q.status === "ALL" ? {} : { archivedAt: q.status === "ARCHIVED" ? { not: null } : null }),
      ...(q.search ? { OR: [{ name: { contains: q.search } }, { code: { contains: q.search } }] } : {}),
      ...(q.teacherId ? { enrollments: { some: { userId: q.teacherId, role: "MANAGER" as const, active: true } } } : {}),
    },
  });
  let list = await classViews(user.orgId, groups);
  if (q.attention === "1") list = list.filter((c) => c.needsAttention);
  const [key, dir] = q.sort.split(":");
  const sign = dir === "desc" ? -1 : 1;
  list.sort((a, b) =>
    key === "students" ? (a.studentCount - b.studentCount) * sign
    : key === "rate" ? ((a.monthRate ?? -1) - (b.monthRate ?? -1)) * sign
    : a.name.localeCompare(b.name) * sign,
  );
  res.json(paginate(list, q));
});

classesRouter.get("/:id", async (req, res) => {
  const group = await mustManage(req.user!, id.parse(req.params.id));
  await ensureToday(req.user!.orgId, [group.id]);
  res.json(await classView(req.user!.orgId, group));
});

// "" means "clear this field"; a missing field means "leave it as it is"
const clearable = z.string().trim().max(60).nullable().optional();
const classSchema = z.object({
  name: z.string({ error: "Enter a class name (2+ characters)." }).trim().min(2, "Enter a class name (2+ characters).").max(80),
  code: clearable,
  room: clearable,
  departmentId: z.number().int().positive().nullable().optional(),
  parentId: z.number().int().positive().nullable().optional(),
  teacherIds: ids.optional(),
  rules: z
    .object({
      kiosk: z.boolean(),
      reasonRequired: z.boolean(),
      markAll: z.boolean(),
      minPct: z.number().int().min(50, "Use a number from 50 to 100.").max(100, "Use a number from 50 to 100."),
    })
    .partial()
    .optional(),
});

async function checkLinks(user: AuthUser, input: Partial<z.infer<typeof classSchema>>, selfId?: number) {
  const orgId = user.orgId;
  if (input.name) {
    const same = await prisma.group.findFirst({ where: { orgId, name: input.name, ...(selfId ? { id: { not: selfId } } : {}) } });
    if (same) throw new AppError(409, "Check the highlighted fields.", { name: `There's already a class called ${input.name}.` });
  }
  if (input.departmentId && !(await prisma.department.findFirst({ where: { id: input.departmentId, orgId } }))) {
    throw new AppError(400, "Check the highlighted fields.", { departmentId: "Pick a department." });
  }
  if (input.parentId && (input.parentId === selfId || !(await prisma.group.findFirst({ where: { id: input.parentId, orgId } })))) {
    throw new AppError(400, "Check the highlighted fields.", { parentId: "Pick another class." });
  }
  if (input.teacherIds) await assertTeachers(orgId, input.teacherIds);
}

async function assertTeachers(orgId: number, teacherIds: number[]) {
  const found = await prisma.user.count({ where: { orgId, role: "MANAGER", id: { in: teacherIds } } });
  if (found !== new Set(teacherIds).size) throw new AppError(400, "One of the teachers does not exist.");
}

classesRouter.post("/", async (req, res) => {
  const user = req.user!;
  const input = classSchema.parse(req.body);
  if (!input.departmentId) throw new AppError(400, "Check the highlighted fields.", { departmentId: "Pick a department." });
  await checkLinks(user, input);
  // a teacher who creates a class becomes its teacher; only an admin picks others
  const teacherIds = user.role === "ADMIN" ? (input.teacherIds ?? []) : [user.id];
  const group = await prisma.$transaction(async (tx) => {
    const created = await tx.group.create({
      data: {
        orgId: user.orgId, name: input.name, code: input.code || null, room: input.room || null,
        departmentId: input.departmentId, parentId: input.parentId ?? null, rules: { ...DEFAULT_RULES, ...input.rules },
      },
    });
    for (const teacherId of teacherIds) await addToClass(tx, teacherId, created.id, "MANAGER");
    return created;
  });
  res.status(201).json(await classView(user.orgId, group));
});

classesRouter.patch("/:id", async (req, res) => {
  const user = req.user!;
  const group = await mustManage(user, id.parse(req.params.id));
  const input = classSchema.partial().parse(req.body);
  await checkLinks(user, input, group.id);
  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.group.update({
      where: { id: group.id },
      data: {
        name: input.name,
        code: input.code === undefined ? undefined : input.code || null,
        room: input.room === undefined ? undefined : input.room || null,
        departmentId: input.departmentId ?? undefined,
        parentId: input.parentId,
        rules: input.rules ? { ...rulesOf(group), ...input.rules } : undefined,
      },
    });
    if (input.teacherIds && user.role === "ADMIN") await setTeachers(tx, group.id, input.teacherIds);
    return saved;
  });
  res.json(await classView(user.orgId, updated));
});

type Tx = Parameters<typeof addToClass>[0];
async function setTeachers(tx: Tx, groupId: number, teacherIds: number[]) {
  await tx.enrollment.updateMany({ where: { groupId, role: "MANAGER", userId: { notIn: teacherIds } }, data: { active: false } });
  for (const teacherId of teacherIds) await addToClass(tx, teacherId, groupId, "MANAGER");
}

// Archive at the end of a term (history is kept); { archived: false } brings it back.
classesRouter.post("/:id/archive", requireRole("ADMIN"), async (req, res) => {
  const group = await mustManage(req.user!, id.parse(req.params.id));
  const { archived } = z.object({ archived: z.boolean().default(true) }).parse(req.body);
  const updated = await prisma.group.update({ where: { id: group.id }, data: { archivedAt: archived ? new Date() : null } });
  res.json(await classView(req.user!.orgId, updated));
});

// ---- Enrollments --------------------------------------------------------------------------------------
classesRouter.get("/:id/enrollments", async (req, res) => {
  const group = await mustManage(req.user!, id.parse(req.params.id));
  const org = await prisma.organization.findUniqueOrThrow({ where: { id: req.user!.orgId } });
  const rows = await prisma.enrollment.findMany({
    where: { groupId: group.id, active: true },
    include: { user: true },
    orderBy: [{ role: "desc" }, { user: { name: "asc" } }],
  });
  const userIds = rows.map((r) => r.userId);
  const [custom, marks] = await Promise.all([
    prisma.timingPolicy.findMany({ where: { orgId: req.user!.orgId, scopeType: "PERSON", scopeId: { in: userIds }, groupId: { in: [0, group.id] } } }),
    prisma.attendance.findMany({
      where: { userId: { in: userIds }, session: { status: "ENDED", date: { gte: dbDate(monthStartOf(todayIn(org.timezone))) } } },
      select: { userId: true, status: true },
    }),
  ]);
  const result = rows
    .sort((a, b) => Number(b.role === "MANAGER") - Number(a.role === "MANAGER"))
    .map((r) => {
      const student = r.role === "MEMBER";
      return {
        user: ref(r.user),
        role: r.role,
        active: r.user.active,
        hasCustomTiming: student && custom.some((c) => c.scopeId === r.userId && Object.keys(fieldsOf(c)).length > 0),
        rate: student ? rate(countStatuses(marks.filter((m) => m.userId === r.userId))) : null,
      };
    });
  res.json(result);
});

classesRouter.patch("/:id/enrollments", async (req, res) => {
  const user = req.user!;
  const group = await mustManage(user, id.parse(req.params.id));
  const input = z.object({ add: ids.default([]), remove: ids.default([]), moveTo: z.number().int().positive().optional(), teachers: ids.optional() }).parse(req.body);
  if ((await prisma.user.count({ where: { orgId: user.orgId, role: "MEMBER", id: { in: input.add } } })) !== new Set(input.add).size) {
    throw new AppError(400, "One of the students does not exist.");
  }
  const target = input.moveTo ? await prisma.group.findFirst({ where: { id: input.moveTo, orgId: user.orgId } }) : null;
  if (input.moveTo && !target) throw new AppError(404, "Class not found");
  if (target && !(await canManageGroup(user, target.id))) throw new AppError(403, "You can only move students to classes you teach.");
  if (input.teachers) {
    if (input.teachers.length === 0) throw new AppError(400, "A class needs at least one teacher.");
    await assertTeachers(user.orgId, input.teachers);
  }

  await prisma.$transaction(async (tx) => {
    for (const userId of input.add) await addToClass(tx, userId, group.id, "MEMBER");
    // only people who really are students here can be removed or moved
    const leaving = await tx.enrollment.findMany({ where: { groupId: group.id, role: "MEMBER", active: true, userId: { in: input.remove } } });
    await tx.enrollment.updateMany({ where: { groupId: group.id, role: "MEMBER", userId: { in: input.remove } }, data: { active: false } });
    if (target) for (const e of leaving) await addToClass(tx, e.userId, target.id, "MEMBER");
    if (input.teachers) await setTeachers(tx, group.id, input.teachers);
    const what = input.teachers ? `${input.teachers.length} teachers` : `+${input.add.length} / −${leaving.length}${target ? ` (moved to ${target.name})` : ""}`;
    await audit(tx, userActor(user), { action: "ENROLLMENT_CHANGE", target: group.name, after: what });
  });
  const studentCount = await prisma.enrollment.count({ where: { groupId: group.id, role: "MEMBER", active: true, user: { active: true } } });
  res.json({ ok: true, studentCount });
});

// ---- Schedule and sessions ----------------------------------------------------------------------------
classesRouter.get("/:id/schedule", async (req, res) => {
  const group = await mustManage(req.user!, id.parse(req.params.id));
  res.json(await listSlots(group.id));
});

classesRouter.put("/:id/schedule", async (req, res) => {
  const group = await mustManage(req.user!, id.parse(req.params.id));
  res.json(await saveSlots(req.user!.orgId, group.id, scheduleSchema.parse(req.body)));
});

classesRouter.get("/:id/sessions", async (req, res) => {
  const group = await mustManage(req.user!, id.parse(req.params.id));
  await ensureToday(req.user!.orgId, [group.id]);
  const sessions = await prisma.session.findMany({ where: { groupId: group.id }, orderBy: { startsAt: "desc" }, take: 60 });
  res.json(await sessionViews(req.user!.orgId, sessions));
});

// ---- Custom timings of students inside this class (ADR-006) ------------------------------------------
classesRouter.get("/:id/custom-timings", async (req, res) => {
  const group = await mustManage(req.user!, id.parse(req.params.id));
  const policies = await prisma.timingPolicy.findMany({ where: { orgId: req.user!.orgId, scopeType: "PERSON", groupId: group.id } });
  const people = await prisma.user.findMany({ where: { orgId: req.user!.orgId, id: { in: policies.map((p) => p.scopeId) } } });
  res.json(
    policies
      .map((p) => ({ student: ref(people.find((u) => u.id === p.scopeId)!), fields: fieldsOf(p) }))
      .filter((c) => Object.keys(c.fields).length > 0),
  );
});

async function studentOfOrg(orgId: number, userId: number) {
  const student = await prisma.user.findFirst({ where: { id: userId, orgId } });
  if (!student) throw new AppError(404, "Student not found");
  return student;
}

classesRouter.put("/:id/custom-timings/:uid", async (req, res) => {
  const user = req.user!;
  const group = await mustManage(user, id.parse(req.params.id));
  const student = await studentOfOrg(user.orgId, id.parse(req.params.uid));
  const all = parseTiming(req.body);
  const fields = Object.fromEntries(Object.entries(all).filter(([k]) => (PERSON_KEYS as string[]).includes(k)));
  await prisma.$transaction(async (tx) => {
    await setPersonTiming(tx, user.orgId, student.id, fields, group.id);
    await audit(tx, userActor(user), { action: "TIMING_CHANGE", target: `${student.name} · ${group.name}`, after: describeTiming(fields) });
  });
  res.json({ ok: true });
});

classesRouter.delete("/:id/custom-timings/:uid", async (req, res) => {
  const user = req.user!;
  const group = await mustManage(user, id.parse(req.params.id));
  const student = await studentOfOrg(user.orgId, id.parse(req.params.uid));
  await prisma.$transaction(async (tx) => {
    await setPersonTiming(tx, user.orgId, student.id, null, group.id);
    await audit(tx, userActor(user), { action: "TIMING_CHANGE", target: `${student.name} · ${group.name}`, after: "Cleared" });
  });
  res.json({ ok: true });
});
