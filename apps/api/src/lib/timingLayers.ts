// Loads an organization's timing rows once, then answers "which timing applies here?" for any class,
// session or person. Used by sessions, scans, records and reports, so they all agree.
import type { TimingPolicy } from "@prisma/client";
import { hhmmIn } from "./localTime.js";
import { prisma } from "./prisma.js";
import { effectiveTiming, TIMING_KEYS, type Layer, type Source, type TimingFields, type Weekday } from "./timing.js";

// A database row -> only the fields that are set
export function fieldsOf(row: TimingPolicy | null | undefined): TimingFields {
  const out: Record<string, unknown> = {};
  if (row) for (const k of TIMING_KEYS) if (row[k] !== null) out[k] = k === "workingDays" ? (row[k] as string).split(",") : row[k];
  return out as TimingFields;
}

// Fields from the web -> database columns (a missing field is stored as empty = inherit)
export function columnsOf(f: TimingFields) {
  return {
    startTime: f.startTime ?? null,
    endTime: f.endTime ?? null,
    opensBeforeMin: f.opensBeforeMin ?? null,
    graceMin: f.graceMin ?? null,
    lateCutoffMin: f.lateCutoffMin ?? null,
    afterCutoff: f.afterCutoff ?? null,
    closesAfterEndMin: f.closesAfterEndMin ?? null,
    workingDays: f.workingDays ? (f.workingDays as Weekday[]).join(",") : null,
  };
}

// "startTime 09:00 · graceMin 10", for the audit log
export const describeTiming = (f: TimingFields) =>
  TIMING_KEYS.filter((k) => f[k] !== undefined).map((k) => `${k} ${Array.isArray(f[k]) ? (f[k] as string[]).join(" ") : f[k]}`).join(" · ") || "Nothing set";

export type SessionTiming = { id: number; startsAt: Date; endsAt: Date; scheduleSlotId: number | null };

export async function loadTiming(orgId: number) {
  const [org, groups, departments, policies] = await Promise.all([
    prisma.organization.findUniqueOrThrow({ where: { id: orgId } }),
    prisma.group.findMany({ where: { orgId }, select: { id: true, name: true, parentId: true, departmentId: true } }),
    prisma.department.findMany({ where: { orgId }, select: { id: true, name: true } }),
    prisma.timingPolicy.findMany({ where: { orgId } }),
  ]);
  const tz = org.timezone;
  const byKey = new Map(policies.map((p) => [`${p.scopeType}:${p.scopeId}:${p.groupId}`, p]));
  const own = (type: Source, scopeId: number, groupId = 0) => fieldsOf(byKey.get(`${type}:${scopeId}:${groupId}`));
  const groupById = new Map(groups.map((g) => [g.id, g]));
  const departmentById = new Map(departments.map((d) => [d.id, d]));

  // Highest priority first
  function layers(groupId?: number, session?: SessionTiming, userId?: number, exclude: string[] = []): Layer[] {
    const out: Layer[] = [];
    const add = (source: Source, name: string, fields: TimingFields) => {
      if (Object.keys(fields).length) out.push({ source, name, fields });
    };
    const group = groupId ? groupById.get(groupId) : undefined;
    // the person's timing for all classes, with the one for this class on top
    if (userId) add("PERSON", "Own custom timing", { ...own("PERSON", userId), ...(group ? own("PERSON", userId, group.id) : {}) });
    if (session) {
      add("SESSION", "Today only", own("SESSION", session.id));
      add("SCHEDULE", session.scheduleSlotId ? "Weekly schedule" : "Extra session", { startTime: hhmmIn(session.startsAt, tz), endTime: hhmmIn(session.endsAt, tz) });
    }
    if (group) {
      add("GROUP", `Class: ${group.name}`, own("GROUP", group.id));
      const parent = group.parentId ? groupById.get(group.parentId) : undefined;
      if (parent) add("GROUP", `Class: ${parent.name}`, own("GROUP", parent.id));
      const dept = group.departmentId ? departmentById.get(group.departmentId) : undefined;
      if (dept) add("DEPARTMENT", `Department: ${dept.name}`, own("DEPARTMENT", dept.id));
    }
    out.push({ source: "ORG", name: "Organization default", fields: own("ORG", orgId) });
    return out.filter((l) => !exclude.includes(l.source));
  }

  const effective = (...args: Parameters<typeof layers>) => effectiveTiming(layers(...args));
  return { tz, org, own, layers, effective };
}
export type Timings = Awaited<ReturnType<typeof loadTiming>>;
