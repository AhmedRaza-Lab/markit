// Business logic for the organization.
import type { Prisma } from "@prisma/client";
import { columnsOf } from "../../lib/timingLayers.js";
import { fromMin, toMin, type Weekday } from "../../lib/timing.js";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../lib/errors.js";
import type { OnboardingInput, UpdateOrgInput } from "./schema.js";

// Saves the old three rules into the organization's default timing (what the app really uses).
async function saveOrgTiming(tx: Prisma.TransactionClient, orgId: number, input: UpdateOrgInput) {
  const where = { scopeType: "ORG" as const, scopeId: orgId, groupId: 0 };
  const old = await tx.timingPolicy.findFirst({ where });
  const startTime = input.dayStart ?? old?.startTime ?? "09:00";
  const graceMin = input.lateAfterMinutes ?? old?.graceMin ?? 5;
  const columns = columnsOf({
    startTime,
    // keep the end after the start
    endTime: old?.endTime && old.endTime > startTime ? old.endTime : fromMin(Math.min(toMin(startTime) + 480, 23 * 60 + 59)),
    opensBeforeMin: old?.opensBeforeMin ?? 15,
    graceMin,
    lateCutoffMin: Math.max(old?.lateCutoffMin ?? 30, graceMin),
    afterCutoff: old?.afterCutoff ?? "LATE",
    closesAfterEndMin: old?.closesAfterEndMin ?? 0,
    workingDays: input.workingDays ?? (old?.workingDays?.split(",") as Weekday[] | undefined),
  });
  await tx.timingPolicy.upsert({ where: { scopeType_scopeId_groupId: where }, update: columns, create: { orgId, ...where, ...columns } });
}

// PATCH /orgs/current: only the fields that were sent are changed.
export function updateOrg(orgId: number, input: UpdateOrgInput) {
  return prisma.$transaction(async (tx) => {
    await saveOrgTiming(tx, orgId, input);
    return tx.organization.update({
      where: { id: orgId },
      data: { dayStart: input.dayStart, lateAfterMinutes: input.lateAfterMinutes, workingDays: input.workingDays?.join(",") },
    });
  });
}

// First-login setup. Saves the org details and creates the classes, then marks the org as onboarded.
export async function finishOnboarding(orgId: number, input: OnboardingInput) {
  const org = await prisma.organization.findUniqueOrThrow({ where: { id: orgId } });
  if (org.onboardedAt) throw new AppError(409, "Setup is already finished");

  const classes = [...new Set(input.classes)]; // drop duplicate names

  await prisma.$transaction(async (tx) => {
    await tx.organization.update({
      where: { id: orgId },
      data: {
        name: input.name,
        type: input.type,
        dayStart: input.dayStart,
        lateAfterMinutes: input.lateAfterMinutes,
        workingDays: input.workingDays.join(","),
        onboardedAt: new Date(),
      },
    });
    await saveOrgTiming(tx, orgId, input);
    const department = input.department
      ? await tx.department.upsert({ where: { orgId_name: { orgId, name: input.department } }, update: {}, create: { orgId, name: input.department } })
      : null;
    for (const name of classes) {
      await tx.group.upsert({ where: { orgId_name: { orgId, name } }, update: {}, create: { orgId, name, departmentId: department?.id } });
    }
  });
}
