// Approved leave: which of these people are on leave on a given date?
import type { Prisma } from "@prisma/client";
import { dbDate } from "./localTime.js";
import { prisma } from "./prisma.js";

// userId -> leave id, for the approved leaves that cover `date`
export async function leavesOn(userIds: number[], date: string, db: Prisma.TransactionClient | typeof prisma = prisma) {
  const day = dbDate(date);
  const rows = await db.leaveRequest.findMany({ where: { userId: { in: userIds }, status: "APPROVED", fromDate: { lte: day }, toDate: { gte: day } } });
  return new Map(rows.map((l) => [l.userId, l.id]));
}
