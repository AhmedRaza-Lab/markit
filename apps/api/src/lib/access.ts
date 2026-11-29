// Who may see or change which class. ADMIN: every class of the organization.
// MANAGER (teacher): only classes where they have an active MANAGER enrollment.
import type { AuthUser } from "../middleware/auth.js";
import { AppError } from "./errors.js";
import { prisma } from "./prisma.js";

export async function canManageGroup(user: AuthUser, groupId: number): Promise<boolean> {
  if (user.role === "ADMIN") return (await prisma.group.count({ where: { id: groupId, orgId: user.orgId } })) > 0;
  if (user.role !== "MANAGER") return false;
  return (await prisma.enrollment.count({ where: { userId: user.id, groupId, role: "MANAGER", active: true, group: { orgId: user.orgId } } })) > 0;
}

// Throws 404 for an unknown class, 403 for somebody else's class.
export async function mustManage(user: AuthUser, groupId: number, message = "You can only manage classes you teach.") {
  const group = await prisma.group.findFirst({ where: { id: groupId, orgId: user.orgId } });
  if (!group) throw new AppError(404, "Class not found");
  if (!(await canManageGroup(user, groupId))) throw new AppError(403, message);
  return group;
}

export async function myGroupIds(user: AuthUser): Promise<number[]> {
  const where = user.role === "ADMIN"
    ? { orgId: user.orgId }
    : { orgId: user.orgId, enrollments: { some: { userId: user.id, role: "MANAGER" as const, active: true } } };
  return (await prisma.group.findMany({ where, select: { id: true } })).map((g) => g.id);
}

// The classes a student is enrolled in right now
export async function memberGroupIds(userId: number): Promise<number[]> {
  const rows = await prisma.enrollment.findMany({ where: { userId, role: "MEMBER", active: true, group: { archivedAt: null } }, select: { groupId: true } });
  return rows.map((r) => r.groupId);
}
