// Zod schema for a person's custom timing (ADR-006). null = "use the organization's value".
import { z } from "zod";
import { timingFields } from "../orgs/schema.js";

export const timingSchema = z.object({
  dayStart: timingFields.dayStart.nullable(),
  lateAfterMinutes: timingFields.lateAfterMinutes.nullable(),
  workingDays: timingFields.workingDays.nullable(),
});

// Empty text fields from forms ("") count as "not given".
const optionalText = (max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(max).optional());
const email = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
  z.string().trim().toLowerCase().email("Enter a valid email").max(120).optional(),
);
const role = z.enum(["ADMIN", "MANAGER", "MEMBER"]);
const password = z.string().min(6, "At least 6 characters").max(100);
const groupIds = z.array(z.number().int().positive()).max(30);

// Admin adds one person. They need an email or an ID code to log in with. There is no OTP in V1: the admin sets the password.
export const createMemberSchema = z
  .object({ name: z.string().trim().min(1, "Enter a name").max(100), role, email, code: optionalText(40), password, groupIds: groupIds.default([]) })
  .refine((v) => v.email || v.code, { message: "Enter an email or an ID code", path: ["code"] });

// Edit details / deactivate. Send only what changed. email and code can be set to null to remove them.
export const updateMemberSchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(100).optional(),
  role: role.optional(),
  email: email.nullable(),
  code: optionalText(40).nullable(),
  active: z.boolean().optional(),
  groupIds: groupIds.optional(),
}).partial();

export const resetPasswordSchema = z.object({ password });

export type CreateMember = z.infer<typeof createMemberSchema>;
export type UpdateMember = z.infer<typeof updateMemberSchema>;

// One spreadsheet row, as the browser read it (all cells are text). The admin can write "Student", "Teacher", "Employee"...
const ROLE_WORDS: Record<string, "ADMIN" | "MANAGER" | "MEMBER"> = {
  admin: "ADMIN",
  teacher: "MANAGER",
  manager: "MANAGER",
  student: "MEMBER",
  employee: "MEMBER",
  member: "MEMBER",
};
const cell = (max: number) => z.preprocess((v) => (v == null ? undefined : String(v)), optionalText(max));

const importRowSchema = z.object({
  name: z.preprocess((v) => (v == null ? "" : String(v)), z.string().trim().min(1, "Name is missing").max(100)),
  code: cell(40),
  email: z.preprocess((v) => (v == null || String(v).trim() === "" ? undefined : String(v)), z.string().trim().toLowerCase().email("Email is not valid").max(120).optional()),
  password: cell(100), // optional: when empty, the ID code is the first password
  role: z.preprocess(
    (v) => (v == null || String(v).trim() === "" ? "member" : String(v).trim().toLowerCase()),
    z.string().refine((v) => v in ROLE_WORDS, "Role must be Student, Teacher, Employee, Manager, Member or Admin").transform((v) => ROLE_WORDS[v]),
  ),
  className: cell(80),
});

// POST /members/import. dryRun = true only checks the rows (the preview); false also saves the valid ones.
export const importSchema = z.object({
  rows: z.array(z.record(z.string(), z.unknown())).min(1, "The file has no rows").max(500, "Import at most 500 rows at a time"),
  dryRun: z.boolean().default(true),
});

export { importRowSchema };
export type ImportRow = z.infer<typeof importRowSchema>;

// GET /members?search=&groupId=&role=&page=  (all optional)
export const listQuerySchema = z.object({
  search: z.string().trim().max(50).optional(),
  groupId: z.coerce.number().int().positive().optional(),
  role: z.enum(["ADMIN", "MANAGER", "MEMBER"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
});

export type ListQuery = z.infer<typeof listQuerySchema>;
export type TimingInput = z.infer<typeof timingSchema>;
