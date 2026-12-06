// Leave requests: a student or teacher applies; an admin (or, for students, their teacher) approves or rejects.
// Approving turns the person's ABSENT rows inside the leave dates into LEAVE.
import type { LeaveStatus, Prisma, Role } from "@prisma/client";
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
  user: { select: { id: true, name: true, code: true, role: true } },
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

// Whose requests may this reviewer see? ADMIN: students and teachers of the organization (not their own).
// MANAGER: only students of the classes they teach.
function reviewable(caller: Caller): Prisma.LeaveRequestWhereInput {
  if (caller.role === "ADMIN") return { userId: { not: caller.id }, user: { orgId: caller.orgId, role: { in: ["MEMBER", "MANAGER"] } } };
  return {
    user: {
      orgId: caller.orgId,
      role: "MEMBER",
      enrollments: { some: { role: "MEMBER", active: true, group: { enrollments: { some: { userId: caller.id, role: "MANAGER", active: true } } } } },
    },
  };
}

export function listForReview(caller: Caller, status?: LeaveStatus) {
  return prisma.leaveRequest.findMany({ where: { ...reviewable(caller), ...(status ? { status } : {}) }, select, orderBy: { id: "desc" }, take: 200 });
}

export function pendingCount(caller: Caller) {
  return prisma.leaveRequest.count({ where: { ...reviewable(caller), status: "PENDING" } });
}

export async function review(caller: Caller, id: number, decision: "APPROVED" | "REJECTED") {
  const leave = await prisma.leaveRequest.findFirst({ where: { id, ...reviewable(caller) } });
  if (!leave) throw new AppError(404, "Leave request not found");

  return prisma.$transaction(async (tx) => {
    // only one reviewer wins
    const changed = await tx.leaveRequest.updateMany({
      where: { id, status: "PENDING" },
      data: { status: decision, reviewedById: caller.id, reviewedAt: new Date() },
    });
    if (changed.count === 0) throw new AppError(409, "This request was already reviewed");
    // ABSENT results inside the leave dates become LEAVE
    if (decision === "APPROVED") {
      await tx.attendance.updateMany({
        where: { userId: leave.userId, status: "ABSENT", session: { date: { gte: leave.fromDate, lte: leave.toDate } } },
        data: { status: "LEAVE", source: "LEAVE", leaveId: leave.id, lateByMin: null, checkedInAt: null },
      });
    }
    return tx.leaveRequest.findUniqueOrThrow({ where: { id }, select });
  });
}

// Undo a decision (dashboard "Undo"): only the person who decided, only within 10 minutes.
// The request goes back to PENDING; if it was approved, the rows it turned into LEAVE become ABSENT again.
export const UNDO_MINUTES = 10;
export async function undoReview(caller: Caller, id: number) {
  const leave = await prisma.leaveRequest.findFirst({ where: { id, ...reviewable(caller) } });
  if (!leave) throw new AppError(404, "Leave request not found");
  if (leave.status === "PENDING") throw new AppError(409, "This request has no decision to undo");
  if (leave.reviewedById !== caller.id) throw new AppError(403, "Only the person who decided can undo it");
  if (!leave.reviewedAt || Date.now() - leave.reviewedAt.getTime() > UNDO_MINUTES * 60000) {
    throw new AppError(409, `Undo is only possible within ${UNDO_MINUTES} minutes`);
  }

  return prisma.$transaction(async (tx) => {
    const changed = await tx.leaveRequest.updateMany({
      where: { id, status: leave.status, reviewedById: caller.id },
      data: { status: "PENDING", reviewedById: null, reviewedAt: null },
    });
    if (changed.count === 0) throw new AppError(409, "This request changed in the meantime");
    if (leave.status === "APPROVED") {
      await tx.attendance.updateMany({
        where: { leaveId: leave.id, status: "LEAVE", source: "LEAVE" },
        data: { status: "ABSENT", source: "AUTO_ABSENT", leaveId: null },
      });
    }
    return tx.leaveRequest.findUniqueOrThrow({ where: { id }, select });
  });
}
