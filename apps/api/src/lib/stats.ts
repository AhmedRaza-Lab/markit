// Shared helpers for dates and attendance numbers (dashboard, my attendance, register, Excel).
// One rule everywhere: a person has ONE result per day. If a day had several sessions, the best result wins.
import type { AttendanceStatus, Prisma, Role } from "@prisma/client";
import { z } from "zod";

// "2026-11" -> a month. Missing = this month.
export const monthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Month must look like 2026-11")
  .optional();

export function monthRange(month?: string) {
  const now = new Date();
  const [y, m] = month ? month.split("-").map(Number) : [now.getFullYear(), now.getMonth() + 1];
  return {
    month: `${y}-${String(m).padStart(2, "0")}`,
    start: new Date(y, m - 1, 1), // local midnight, 1st
    end: new Date(y, m, 1), // local midnight, 1st of next month
    daysInMonth: new Date(y, m, 0).getDate(),
    year: y,
    monthIndex: m - 1,
  };
}

export function dayRange(date = new Date()) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return { start, end: new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1) };
}

// "2026-11-25" in local time (used to group sessions by day)
export function dateKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Several results on one day -> one. PRESENT beats LATE beats LEAVE beats ABSENT.
const ORDER: AttendanceStatus[] = ["PRESENT", "LATE", "LEAVE", "ABSENT"];
export function dayStatus(statuses: AttendanceStatus[]): AttendanceStatus | null {
  return ORDER.find((s) => statuses.includes(s)) ?? null;
}

// Counts + percent for a list of day results. Leave days are not counted for or against the person.
export function summarize(days: (AttendanceStatus | null)[]) {
  const count = (s: AttendanceStatus) => days.filter((d) => d === s).length;
  const present = count("PRESENT");
  const late = count("LATE");
  const absent = count("ABSENT");
  const leave = count("LEAVE");
  const counted = present + late + absent;
  return { present, late, absent, leave, percent: counted === 0 ? null : Math.round(((present + late) / counted) * 100) };
}

export const SHORT_BELOW = 75; // a person under this % is "short"

// Which classes may this caller look at? ADMIN: the whole organization. MANAGER: only classes they manage.
export function groupWhere(caller: { id: number; orgId: number; role: Role }): Prisma.GroupWhereInput {
  return {
    orgId: caller.orgId,
    ...(caller.role === "ADMIN" ? {} : { memberships: { some: { userId: caller.id, isManager: true } } }),
  };
}
