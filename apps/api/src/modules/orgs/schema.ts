// Zod schemas for the organization: the onboarding form and the Settings → Attendance rules form.
import { z } from "zod";

const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] as const;

// The three timing rules, used by onboarding and by Settings (also by custom timings per person later).
export const timingFields = {
  dayStart: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 09:00"),
  lateAfterMinutes: z.number().int().min(0, "Cannot be negative").max(240, "Maximum is 240 minutes"),
  workingDays: z.array(z.enum(DAYS)).min(1, "Pick at least one working day"),
};

export const onboardingSchema = z.object({
  type: z.enum(["SCHOOL", "COLLEGE", "OFFICE", "OTHER"]), // step 1
  name: z.string().trim().min(1, "Enter the organization name").max(100),
  department: z.string().trim().max(80).optional(), // optional: applied to every class created below
  classes: z.array(z.string().trim().min(1).max(80)).max(30), // each one becomes a Group
  ...timingFields,
});

// Settings → Attendance rules: send only the fields that changed.
export const updateOrgSchema = z.object(timingFields).partial();

export type OnboardingInput = z.infer<typeof onboardingSchema>;
export type UpdateOrgInput = z.infer<typeof updateOrgSchema>;
