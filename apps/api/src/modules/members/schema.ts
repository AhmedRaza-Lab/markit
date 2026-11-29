// Zod schemas for the Excel import.
import { z } from "zod";

// Empty text fields from forms ("") count as "not given".
const optionalText = (max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(max).optional());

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
