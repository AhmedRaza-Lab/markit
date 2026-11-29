// Reports: the report tabs, the monthly register and its Excel file. ADMIN, or a teacher for their own classes.
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { mustManage, myGroupIds } from "../../lib/access.js";
import { monthStartOf, todayIn } from "../../lib/localTime.js";
import { prisma } from "../../lib/prisma.js";
import { id, month, optDate, optId, search } from "../../lib/validate.js";
import { register, registerXlsx } from "./register.js";
import { report } from "./service.js";

export const reportsRouter = Router();
reportsRouter.use(requireAuth, requireRole("ADMIN", "MANAGER"));

reportsRouter.get("/v2/:type", async (req, res) => {
  const type = z.enum(["overview", "by-class", "by-student", "late", "absent", "leave"]).parse(req.params.type);
  const q = z
    .object({
      from: optDate,
      to: optDate,
      departmentId: optId,
      classId: optId,
      studentId: optId,
      status: z.preprocess((v) => v || undefined, z.enum(["PRESENT", "LATE", "ABSENT", "LEAVE"]).optional()),
      search,
    })
    .parse(req.query);
  const user = req.user!;
  const mine = await myGroupIds(user);
  const groups = await prisma.group.findMany({ where: { id: { in: mine }, departmentId: q.departmentId, AND: q.classId ? { id: q.classId } : undefined } });
  const org = await prisma.organization.findUniqueOrThrow({ where: { id: user.orgId } });
  const today = todayIn(org.timezone);
  res.json(
    await report(type, {
      orgId: user.orgId,
      groupIds: groups.map((g) => g.id),
      from: q.from ?? monthStartOf(today),
      to: q.to ?? today,
      studentId: q.studentId,
      status: q.status,
      search: q.search,
    }),
  );
});

const registerQuery = z.object({ classId: id, month });

reportsRouter.get("/register-v2", async (req, res) => {
  const q = registerQuery.parse(req.query);
  res.json(await register(await mustManage(req.user!, q.classId), q.month));
});

reportsRouter.get("/register.xlsx", async (req, res) => {
  const q = registerQuery.parse(req.query);
  const file = await registerXlsx(await mustManage(req.user!, q.classId), q.month);
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="${file.name}"`);
  res.send(Buffer.from(file.buffer as ArrayBuffer));
});
