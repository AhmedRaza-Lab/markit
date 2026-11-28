// Zod checks for the session endpoints. We never trust the request body.
import { z } from "zod";
import { monthSchema } from "../../lib/stats.js";

export const startSessionSchema = z.object({
  groupId: z.number().int().positive(),
});

export const listSessionsSchema = z.object({
  status: z.enum(["LIVE", "ENDED"]).optional(),
  groupId: z.coerce.number().int().positive().optional(),
  month: monthSchema,
});

export const manualSchema = z.object({
  userId: z.number().int().positive(),
  status: z.enum(["PRESENT", "LATE", "ABSENT", "LEAVE"]),
});
