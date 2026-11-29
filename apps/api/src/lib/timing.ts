// The timing rules (Revised Flow Plan §4), written once as plain functions with no database.
// Mirrors apps/web/src/mocks/timing.ts. Layers, first one that sets a field wins:
// PERSON → SESSION → SCHEDULE → GROUP → DEPARTMENT → ORG.

export const WEEKDAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] as const;
export type Weekday = (typeof WEEKDAYS)[number];
export type Source = "PERSON" | "SESSION" | "SCHEDULE" | "GROUP" | "DEPARTMENT" | "ORG";

export type TimingFields = {
  startTime?: string;
  endTime?: string;
  opensBeforeMin?: number;
  graceMin?: number;
  lateCutoffMin?: number;
  afterCutoff?: "LATE" | "ABSENT";
  closesAfterEndMin?: number;
  workingDays?: Weekday[];
};
export type TimingKey = keyof TimingFields;
export type Layer = { source: Source; name: string; fields: TimingFields };
type Effective<V> = { value: V; source: Source; sourceName: string };
export type EffectiveTiming = { [K in TimingKey]-?: Effective<Required<TimingFields>[K]> } & { expectedMinutes: number };

export const TIMING_KEYS: TimingKey[] = ["startTime", "endTime", "opensBeforeMin", "graceMin", "lateCutoffMin", "afterCutoff", "closesAfterEndMin", "workingDays"];
// Fields a student's own custom timing may change (ADR-006)
export const PERSON_KEYS: TimingKey[] = ["startTime", "graceMin", "lateCutoffMin", "workingDays"];

export const FALLBACK: Required<TimingFields> = {
  startTime: "09:00", endTime: "17:00", opensBeforeMin: 15, graceMin: 5, lateCutoffMin: 30,
  afterCutoff: "LATE", closesAfterEndMin: 0, workingDays: ["MON", "TUE", "WED", "THU", "FRI"],
};

export const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
export const fromMin = (min: number) => {
  const m = ((min % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

// layers = highest priority first. Returns each field with its value and where it came from.
export function effectiveTiming(layers: Layer[]): EffectiveTiming {
  const out: Record<string, unknown> = {};
  for (const key of TIMING_KEYS) {
    const layer = layers.find((l) => l.fields[key] !== undefined);
    out[key] = layer
      ? { value: layer.fields[key], source: layer.source, sourceName: layer.name }
      : { value: FALLBACK[key], source: "ORG", sourceName: "Organization default" };
  }
  const t = out as unknown as Omit<EffectiveTiming, "expectedMinutes">;
  return { ...t, expectedMinutes: Math.max(0, toMin(t.endTime.value) - toMin(t.startTime.value)) };
}

export type StatusAt =
  | { result: "TOO_EARLY" }
  | { result: "CLOSED" }
  | { result: "ACCEPTED"; status: "PRESENT" | "LATE" | "ABSENT"; lateByMin: number };

// tMin = the arrival, in minutes from midnight of the session's day.
export function statusAt(tm: EffectiveTiming, tMin: number): StatusAt {
  const start = toMin(tm.startTime.value);
  const end = toMin(tm.endTime.value);
  if (tMin < start - tm.opensBeforeMin.value) return { result: "TOO_EARLY" };
  if (tMin >= end + tm.closesAfterEndMin.value) return { result: "CLOSED" };
  const late = Math.max(0, Math.floor(tMin - start));
  if (tMin <= start + tm.graceMin.value) return { result: "ACCEPTED", status: "PRESENT", lateByMin: 0 };
  if (tMin <= start + tm.lateCutoffMin.value) return { result: "ACCEPTED", status: "LATE", lateByMin: late };
  return { result: "ACCEPTED", status: tm.afterCutoff.value, lateByMin: late };
}
