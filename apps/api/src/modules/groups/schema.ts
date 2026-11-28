// Zod schemas for classes / groups.
import { z } from "zod";

const name = z.string().trim().min(1, "Enter a name").max(80);
const department = z.string().trim().max(80).nullable(); // null or "" = no department

export const createGroupSchema = z.object({ name, department: department.optional() });
export const updateGroupSchema = createGroupSchema.partial();

export type GroupInput = z.infer<typeof createGroupSchema>;
export type GroupUpdate = z.infer<typeof updateGroupSchema>;
