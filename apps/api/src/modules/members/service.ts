// Excel import of people into classes. Every row is checked again on the server.
import bcrypt from "bcryptjs";
import { ensureCredential } from "../../lib/credential.js";
import { addToClass } from "../../lib/people.js";
import { prisma } from "../../lib/prisma.js";
import { importRowSchema, type ImportRow } from "./schema.js";

// Excel import. The browser reads the file and sends the rows; here every row is checked again.
// Rows with errors are reported and skipped, valid rows are saved (unless dryRun = true, the preview).
export async function importMembers(orgId: number, rawRows: Record<string, unknown>[], dryRun: boolean) {
  const groups = await prisma.group.findMany({ where: { orgId }, select: { id: true, name: true } });
  const groupByName = new Map(groups.map((g) => [g.name.toLowerCase(), g.id]));

  // Rows that already exist in the database (email is unique everywhere, code inside this org).
  const emails = rawRows.map((r) => String(r.email ?? "").trim().toLowerCase()).filter(Boolean);
  const codes = rawRows.map((r) => String(r.code ?? "").trim()).filter(Boolean);
  const [usedEmails, usedCodes] = await Promise.all([
    prisma.user.findMany({ where: { email: { in: emails } }, select: { email: true } }),
    prisma.user.findMany({ where: { orgId, code: { in: codes } }, select: { code: true } }),
  ]);
  const takenEmails = new Set(usedEmails.map((u) => u.email));
  const takenCodes = new Set(usedCodes.map((u) => u.code));
  const seenEmails = new Set<string>(); // duplicates inside the file itself
  const seenCodes = new Set<string>();

  const results: { row: number; name: string; ok: boolean; errors: string[] }[] = [];
  const valid: { data: ImportRow; password: string; groupId?: number }[] = [];

  rawRows.forEach((raw, i) => {
    const errors: string[] = [];
    const parsed = importRowSchema.safeParse(raw);
    if (!parsed.success) {
      errors.push(...parsed.error.issues.map((issue) => issue.message));
    } else {
      const d = parsed.data;
      if (!d.email && !d.code) errors.push("Needs an email or an ID code");
      if (d.email && (takenEmails.has(d.email) || seenEmails.has(d.email))) errors.push("Email is already used");
      if (d.code && (takenCodes.has(d.code) || seenCodes.has(d.code))) errors.push("ID code is already used");
      const password = d.password ?? d.code ?? "";
      if (password.length < 6) errors.push("Password needs at least 6 characters (or an ID code of 6+ characters to use as password)");
      let groupId: number | undefined;
      if (d.className) {
        groupId = groupByName.get(d.className.toLowerCase());
        if (!groupId) errors.push(`Class "${d.className}" does not exist (add it on the Classes page first)`);
      }
      if (d.email) seenEmails.add(d.email);
      if (d.code) seenCodes.add(d.code);
      if (errors.length === 0) valid.push({ data: d, password, groupId });
    }
    results.push({ row: i + 2, name: String(raw.name ?? ""), ok: errors.length === 0, errors }); // +2: row 1 is the header
  });

  let created = 0;
  if (!dryRun) {
    for (const v of valid) {
      await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: { orgId, name: v.data.name, email: v.data.email, code: v.data.code, role: v.data.role, passwordHash: await bcrypt.hash(v.password, 10) },
        });
        // admins are not enrolled in classes
        if (v.groupId && v.data.role !== "ADMIN") await addToClass(tx, user.id, v.groupId, v.data.role);
        await ensureCredential(tx, orgId, user.id);
      });
      created++;
    }
  }

  return { dryRun, results, validCount: valid.length, errorCount: results.length - valid.length, created };
}
