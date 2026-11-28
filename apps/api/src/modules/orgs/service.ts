// Business logic for the organization.
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../lib/errors.js";
import type { OnboardingInput, UpdateOrgInput } from "./schema.js";

// Settings → Attendance rules. Only the fields that were sent are changed.
export function updateOrg(orgId: number, input: UpdateOrgInput) {
  return prisma.organization.update({
    where: { id: orgId },
    data: {
      dayStart: input.dayStart,
      lateAfterMinutes: input.lateAfterMinutes,
      workingDays: input.workingDays?.join(","),
    },
  });
}

// First-login setup. Saves the org details and creates the classes, then marks the org as onboarded.
export async function finishOnboarding(orgId: number, input: OnboardingInput) {
  const org = await prisma.organization.findUniqueOrThrow({ where: { id: orgId } });
  if (org.onboardedAt) throw new AppError(409, "Setup is already finished");

  const classes = [...new Set(input.classes)]; // drop duplicate names

  await prisma.$transaction([
    prisma.organization.update({
      where: { id: orgId },
      data: {
        name: input.name,
        type: input.type,
        dayStart: input.dayStart,
        lateAfterMinutes: input.lateAfterMinutes,
        workingDays: input.workingDays.join(","),
        onboardedAt: new Date(),
      },
    }),
    prisma.group.createMany({
      data: classes.map((name) => ({ orgId, name, department: input.department || null })),
    }),
  ]);
}
