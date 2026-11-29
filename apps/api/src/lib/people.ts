// Shared steps for adding or editing a person (students, teachers, Excel import):
// check the login is free, put them in classes, and save their own timing.
import type { EnrollRole, Prisma } from "@prisma/client";
import { AppError } from "./errors.js";
import { prisma } from "./prisma.js";
import type { TimingFields } from "./timing.js";
import { columnsOf } from "./timingLayers.js";

type Db = Prisma.TransactionClient;

// Emails are unique everywhere; ID codes are unique inside one organization. Errors go under the form fields.
export async function assertLoginFree(orgId: number, email?: string | null, code?: string | null, exceptId?: number) {
  const notMe = exceptId ? { id: { not: exceptId } } : {};
  const fields: Record<string, string> = {};
  if (code) {
    const other = await prisma.user.findFirst({ where: { orgId, code, ...notMe } });
    if (other) fields.code = `${code} is already used by ${other.name}.`;
  }
  if (email && (await prisma.user.findFirst({ where: { email, ...notMe } }))) fields.email = "This email is already used.";
  if (Object.keys(fields).length) throw new AppError(409, "Check the highlighted fields.", fields);
}

// Every class id must belong to the caller's organization (never trust ids from the client).
export async function assertGroupsInOrg(orgId: number, groupIds: number[]) {
  const found = await prisma.group.count({ where: { orgId, id: { in: groupIds } } });
  if (found !== new Set(groupIds).size) throw new AppError(400, "One of the classes does not exist.");
}

export function addToClass(db: Db, userId: number, groupId: number, role: EnrollRole) {
  return db.enrollment.upsert({
    where: { userId_groupId: { userId, groupId } },
    update: { role, active: true },
    create: { userId, groupId, role },
  });
}

// Make `groupIds` the person's full list of classes (for this role). Others are switched off, not deleted.
export async function setClasses(db: Db, userId: number, groupIds: number[], role: EnrollRole) {
  await db.enrollment.updateMany({ where: { userId, role, groupId: { notIn: groupIds } }, data: { active: false } });
  for (const groupId of new Set(groupIds)) await addToClass(db, userId, groupId, role);
}

// A person's own timing: groupId 0 = all classes. Pass null or {} to remove it.
export async function setPersonTiming(db: Db, orgId: number, userId: number, fields: TimingFields | null, groupId = 0) {
  const where = { scopeType: "PERSON" as const, scopeId: userId, groupId };
  if (!fields || Object.keys(fields).length === 0) return db.timingPolicy.deleteMany({ where });
  return db.timingPolicy.upsert({
    where: { scopeType_scopeId_groupId: where },
    update: columnsOf(fields),
    create: { orgId, ...where, ...columnsOf(fields) },
  });
}
