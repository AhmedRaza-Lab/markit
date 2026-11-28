// Business logic for groups (classes / teams). Every query is limited to the caller's organization.
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../lib/errors.js";
import type { GroupInput, GroupUpdate } from "./schema.js";

const select = { id: true, name: true, department: true, _count: { select: { memberships: true } } } as const;

export function listGroups(orgId: number) {
  return prisma.group.findMany({ where: { orgId }, select, orderBy: { name: "asc" } });
}

// Names must be unique inside one organization.
async function assertNameFree(orgId: number, name: string, exceptId?: number) {
  const same = await prisma.group.findFirst({ where: { orgId, name, ...(exceptId ? { id: { not: exceptId } } : {}) } });
  if (same) throw new AppError(409, "A group with this name already exists");
}

export async function createGroup(orgId: number, input: GroupInput) {
  await assertNameFree(orgId, input.name);
  return prisma.group.create({ data: { orgId, name: input.name, department: input.department || null }, select });
}

export async function updateGroup(orgId: number, id: number, input: GroupUpdate) {
  const group = await prisma.group.findFirst({ where: { id, orgId } });
  if (!group) throw new AppError(404, "Group not found");
  if (input.name) await assertNameFree(orgId, input.name, id);

  return prisma.group.update({
    where: { id },
    data: {
      name: input.name,
      department: input.department === undefined ? undefined : input.department || null,
    },
    select,
  });
}

// A group that already ran sessions keeps its attendance history, so it cannot be deleted.
export async function deleteGroup(orgId: number, id: number) {
  const group = await prisma.group.findFirst({ where: { id, orgId } });
  if (!group) throw new AppError(404, "Group not found");
  if ((await prisma.session.count({ where: { groupId: id } })) > 0) {
    throw new AppError(409, "This group has attendance history and cannot be deleted");
  }
  await prisma.$transaction([
    prisma.membership.deleteMany({ where: { groupId: id } }), // members themselves are kept
    prisma.group.delete({ where: { id } }),
  ]);
}
