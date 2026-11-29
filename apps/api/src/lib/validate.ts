// Small Zod pieces shared by many routes (ids, dates, pages, timing fields) and the timing rules
// with the same messages as apps/web/src/lib/validate.ts.
import { z } from "zod";
import { AppError } from "./errors.js";
import { toMin, WEEKDAYS, type TimingFields, type TimingKey } from "./timing.js";

const emptyToUndefined = (v: unknown) => (v === "" || v === null ? undefined : v);

export const id = z.coerce.number().int().positive();
export const optId = z.preprocess(emptyToUndefined, id.optional());
export const date = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, "Use a date like 2026-11-29");
export const optDate = z.preprocess(emptyToUndefined, date.optional());
export const month = z.preprocess(emptyToUndefined, z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Month must look like 2026-11").optional());
export const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 09:00");
export const search = z.string().trim().max(60).optional();
export const email = z.string().trim().toLowerCase().email("Enter a valid email address.").max(120);
export const password = z.string().min(6, "At least 6 characters").max(100);
export const ids = z.array(z.number().int().positive()).max(500);

export const pageFields = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(500).default(25),
};
export const paginate = <T>(all: T[], q: { page: number; pageSize: number }) => ({
  items: all.slice((q.page - 1) * q.pageSize, q.page * q.pageSize),
  page: q.page,
  pageSize: q.pageSize,
  total: all.length,
});

const minutes = z.number().optional();
export const timingSchema = z.object({
  startTime: hhmm.optional(),
  endTime: hhmm.optional(),
  opensBeforeMin: minutes,
  graceMin: minutes,
  lateCutoffMin: minutes,
  afterCutoff: z.enum(["LATE", "ABSENT"]).optional(),
  closesAfterEndMin: minutes,
  workingDays: z.array(z.enum(WEEKDAYS)).optional(),
});

// End after start, minutes are whole numbers 0–240, grace not longer than the late cutoff, a working day picked.
export function timingErrors(f: TimingFields) {
  const e: Partial<Record<TimingKey, string>> = {};
  if (f.startTime && f.endTime && toMin(f.endTime) <= toMin(f.startTime)) e.endTime = "End time must be after the start time.";
  for (const k of ["opensBeforeMin", "graceMin", "lateCutoffMin", "closesAfterEndMin"] as const) {
    const v = f[k];
    if (v !== undefined && (!Number.isInteger(v) || v < 0 || v > 240)) e[k] = "Use a whole number from 0 to 240.";
  }
  if (f.graceMin !== undefined && f.lateCutoffMin !== undefined && f.graceMin > f.lateCutoffMin) e.graceMin = "Grace can't be longer than the late cutoff.";
  if (f.workingDays && f.workingDays.length === 0) e.workingDays = "Pick at least one working day.";
  return e;
}

export function assertTiming(f: TimingFields) {
  const e = timingErrors(f);
  if (Object.keys(e).length) throw new AppError(400, "Check the timing.", e as Record<string, string>);
  return f;
}
export const parseTiming = (body: unknown): TimingFields => assertTiming(timingSchema.parse(body));
