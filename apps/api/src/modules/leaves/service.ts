// Leave requests: a member applies, an admin (or the teacher of that member's class) approves or rejects.
// Approving turns the person's ABSENT rows inside the leave dates into LEAVE.
import type { LeaveStatus, Role } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../lib/errors.js";
import type { z } from "zod";
import type { applyLeaveSchema } from "./schema.js";

type Caller = { id: number; orgId: number; role: Role };

const select = {
  id: true,
  type: true,
  fromDate: true,
  toDate: true,
  reason: true,
  status: true,
  user: { select: { id: true, name: true, code: true } },
  reviewedBy: { select: { name: true } },
} as const;

// "2026-11-25" -> the value stored in a @db.Date column (midnight UTC)
const toDbDate = (text: string) => new Date(`${text}T00:00:00.000Z`);

export function apply(caller: Caller, input: z.infer<typeof applyLeaveSchema>) {
  return prisma.leaveRequest.create({
    data: { userId: caller.id, type: input.type, fromDate: toDbDate(input.fromDate), toDate: toDbDate(input.toDate), reason: input.reason || null },
    select,
  });
}

export function listMine(caller: Caller) {
  return prisma.leaveRequest.findMany({ where: { userId: caller.id }, select, orderBy: { id: "desc" } });
}

// Which people's requests may this reviewer see? ADMIN: the whole organization.
// MANAGER: only members of the classes they manage.
function reviewableUsers(caller: Caller) {
  return {
    orgId: caller.orgId,
    ...(caller.role === "ADMIN" ? {} : { memberships: { some: { group: { memberships: { some: { userId: caller.id, isManager: true } } } } } }),
  };
}

export function listForReview(caller: Caller, status?: LeaveStatus) {
  return prisma.leaveRequest.findMany({
    where: { user: { ...reviewableUsers(caller), role: "MEMBER" }, ...(status ? { status } : {}) },
    select,
    orderBy: { id: "desc" },
    take: 200,
  });
}

export function pendingCount(caller: Caller) {
  return prisma.leaveRequest.count({ where: { status: "PENDING", user: { ...reviewableUsers(caller), role: "MEMBER" } } });
}

export async function review(caller: Caller, id: number, decision: "APPROVED" | "REJECTED") {
  const leave = await prisma.leaveRequest.findFirst({ where: { id, user: { ...reviewableUsers(caller), role: "MEMBER" } } });
  if (!leave) throw new AppError(404, "Leave request not found");
  if (leave.status !== "PENDING") throw new AppError(409, "This request was already reviewed");

  // Sessions whose (local) date lies inside the leave dates
  const from = new Date(leave.fromDate.getUTCFullYear(), leave.fromDate.getUTCMonth(), leave.fromDate.getUTCDate());
  const until = new Date(leave.toDate.getUTCFullYear(), leave.toDate.getUTCMonth(), leave.toDate.getUTCDate() + 1);

  const [updated] = await prisma.$transaction([
    prisma.leaveRequest.update({ where: { id }, data: { status: decision, reviewedById: caller.id }, select }),
    ...(decision === "APPROVED"
      ? [
          prisma.attendance.updateMany({
            where: { userId: leave.userId, status: "ABSENT", session: { startsAt: { gte: from, lt: until } } },
            data: { status: "LEAVE" },
          }),
        ]
      : []),
  ]);
  return updated;
}

