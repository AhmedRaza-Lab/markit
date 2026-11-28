// Business logic for members. Every query is limited to the caller's organization (orgId).
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../lib/errors.js";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import QRCode from "qrcode";
import type { Prisma } from "@prisma/client";
import { importRowSchema, type CreateMember, type ImportRow, type ListQuery, type TimingInput, type UpdateMember } from "./schema.js";

const publicSelect = { id: true, name: true, email: true, code: true, role: true, active: true } as const;

// Emails are unique everywhere; ID codes are unique inside one organization.
async function assertLoginFree(orgId: number, email?: string | null, code?: string | null, exceptId?: number) {
  const notMe = exceptId ? { id: { not: exceptId } } : {};
  if (email && (await prisma.user.findFirst({ where: { email, ...notMe } }))) throw new AppError(409, "This email is already used");
  if (code && (await prisma.user.findFirst({ where: { orgId, code, ...notMe } }))) throw new AppError(409, "This ID code is already used");
}

// Every group id must belong to the caller's organization (never trust ids from the client).
async function assertGroupsInOrg(orgId: number, groupIds: number[]) {
  const found = await prisma.group.count({ where: { orgId, id: { in: groupIds } } });
  if (found !== new Set(groupIds).size) throw new AppError(400, "One of the classes does not exist");
}

export async function createMember(orgId: number, input: CreateMember) {
  await assertLoginFree(orgId, input.email, input.code);
  await assertGroupsInOrg(orgId, input.groupIds);

  return prisma.user.create({
    data: {
      orgId,
      name: input.name,
      email: input.email,
      code: input.code,
      role: input.role,
      passwordHash: await bcrypt.hash(input.password, 10),
      qrToken: randomBytes(16).toString("hex"), // personal QR (roadmap step 12)
      memberships: { create: [...new Set(input.groupIds)].map((groupId) => ({ groupId, isManager: input.role === "MANAGER" })) },
    },
    select: publicSelect,
  });
}

// Edit details, change role, deactivate / reactivate, move between classes.
export async function updateMember(orgId: number, actorId: number, id: number, input: UpdateMember) {
  const user = await prisma.user.findFirst({ where: { id, orgId } });
  if (!user) throw new AppError(404, "Member not found");

  // An admin must not lock themselves out.
  if (id === actorId && (input.active === false || (input.role && input.role !== "ADMIN"))) {
    throw new AppError(409, "You cannot deactivate or demote yourself");
  }

  await assertLoginFree(orgId, input.email, input.code, id);
  if (input.groupIds) await assertGroupsInOrg(orgId, input.groupIds);

  const role = input.role ?? user.role;
  const hasLogin = (input.email === undefined ? user.email : input.email) || (input.code === undefined ? user.code : input.code);
  if (!hasLogin) throw new AppError(400, "A member needs an email or an ID code");

  return prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id },
      data: { name: input.name, role: input.role, email: input.email, code: input.code, active: input.active },
      select: publicSelect,
    });
    if (input.groupIds) {
      await tx.membership.deleteMany({ where: { userId: id } });
      await tx.membership.createMany({ data: [...new Set(input.groupIds)].map((groupId) => ({ userId: id, groupId, isManager: role === "MANAGER" })) });
    } else if (input.role) {
      await tx.membership.updateMany({ where: { userId: id }, data: { isManager: role === "MANAGER" } });
    }
    return updated;
  });
}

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
        if (!groupId) errors.push(`Class "${d.className}" does not exist (add it in Settings first)`);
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
      await prisma.user.create({
        data: {
          orgId,
          name: v.data.name,
          email: v.data.email,
          code: v.data.code,
          role: v.data.role,
          passwordHash: await bcrypt.hash(v.password, 10),
          qrToken: randomBytes(16).toString("hex"),
          memberships: v.groupId ? { create: { groupId: v.groupId, isManager: v.data.role === "MANAGER" } } : undefined,
        },
      });
      created++;
    }
  }

  return { dryRun, results, validCount: valid.length, errorCount: results.length - valid.length, created };
}

// Personal QR for the ID card. The QR contains the member's secret qrToken (the kiosk looks the person up by it).
// People created before QR existed (e.g. from the seed) get their token the first time it is asked for.
export async function getQr(orgId: number, id: number) {
  const user = await prisma.user.findFirst({ where: { id, orgId }, include: { org: { select: { name: true } } } });
  if (!user) throw new AppError(404, "Member not found");

  const qrToken = user.qrToken ?? randomBytes(16).toString("hex");
  if (!user.qrToken) await prisma.user.update({ where: { id }, data: { qrToken } });

  const svg = await QRCode.toString(qrToken, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  return { name: user.name, code: user.code, orgName: user.org.name, svg };
}

// No OTP / email in V1: the admin types a new password for the person.
export async function resetPassword(orgId: number, id: number, password: string) {
  const user = await prisma.user.findFirst({ where: { id, orgId } });
  if (!user) throw new AppError(404, "Member not found");
  await prisma.user.update({ where: { id }, data: { passwordHash: await bcrypt.hash(password, 10) } });
}

const PAGE_SIZE = 20;

// Members table: filter by search / group / role, 20 per page. Also returns a count per role for the tabs.
export async function listMembers(orgId: number, q: ListQuery) {
  // Filters that apply to the tab counts too (everything except the role tab itself).
  const base: Prisma.UserWhereInput = { orgId };
  if (q.search) base.OR = [{ name: { contains: q.search } }, { code: { contains: q.search } }, { email: { contains: q.search } }];
  if (q.groupId) base.memberships = { some: { groupId: q.groupId } };

  const where: Prisma.UserWhereInput = q.role ? { ...base, role: q.role } : base;

  const [rows, total, perRole] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { name: "asc" },
      skip: (q.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        code: true,
        role: true,
        active: true,
        dayStart: true,
        lateAfterMinutes: true,
        workingDays: true,
        memberships: { select: { group: { select: { id: true, name: true } } } },
      },
    }),
    prisma.user.count({ where }),
    prisma.user.groupBy({ by: ["role"], where: base, _count: { _all: true } }),
  ]);

  const counts = { ADMIN: 0, MANAGER: 0, MEMBER: 0 };
  for (const r of perRole) counts[r.role] = r._count._all;

  const members = rows.map(({ memberships, dayStart, lateAfterMinutes, workingDays, ...u }) => ({
    ...u,
    groups: memberships.map((m) => m.group),
    hasCustomTiming: dayStart !== null || lateAfterMinutes !== null || workingDays !== null,
  }));

  return { members, total, page: q.page, pageSize: PAGE_SIZE, counts };
}

const timingSelect = { id: true, name: true, code: true, dayStart: true, lateAfterMinutes: true, workingDays: true } as const;

// People who have at least one custom timing value.
export function listCustomTimings(orgId: number) {
  return prisma.user.findMany({
    where: { orgId, OR: [{ dayStart: { not: null } }, { lateAfterMinutes: { not: null } }, { workingDays: { not: null } }] },
    select: timingSelect,
    orderBy: { name: "asc" },
  });
}

// Small search used by the "Add custom timing" picker (name or ID code).
export function lookup(orgId: number, q: string) {
  return prisma.user.findMany({
    where: { orgId, active: true, OR: [{ name: { contains: q } }, { code: { contains: q } }] },
    select: { id: true, name: true, code: true },
    orderBy: { name: "asc" },
    take: 8,
  });
}

// Set or clear a person's timing. A user from another organization looks the same as "not found" (404).
export async function setTiming(orgId: number, userId: number, input: TimingInput) {
  const user = await prisma.user.findFirst({ where: { id: userId, orgId } });
  if (!user) throw new AppError(404, "Member not found");

  return prisma.user.update({
    where: { id: userId },
    data: {
      dayStart: input.dayStart,
      lateAfterMinutes: input.lateAfterMinutes,
      workingDays: input.workingDays ? input.workingDays.join(",") : null,
    },
    select: timingSelect,
  });
}
