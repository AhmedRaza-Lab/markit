// Zod checks for leave requests.
import { z } from "zod";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-11-25");

export const applyLeaveSchema = z
  .object({
    type: z.enum(["SICK", "CASUAL", "ANNUAL", "OTHER"]),
    fromDate: day,
    toDate: day,
    reason: z.string().trim().max(500).optional(),
  })
  .refine((v) => v.toDate >= v.fromDate, { message: "End date cannot be before the start date", path: ["toDate"] });

export const listLeavesSchema = z.object({
  mine: z.enum(["1", "0"]).optional(),
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
});
