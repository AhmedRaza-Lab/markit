// Timing rules (ADR-006): decides if a check-in is PRESENT or LATE.
// Pure functions (no database), so they are easy to test with a tiny script.

export type Timing = {
  dayStart: string; // "09:00"
  lateAfterMinutes: number;
  workingDays: string; // "MON,TUE,WED,THU,FRI"
};

// Only the timing columns we need from a User / Organization row.
type TimingSource = {
  dayStart: string | null;
  lateAfterMinutes: number | null;
  workingDays: string | null;
};
type OrgTiming = Timing;

const DAY_CODES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

// Each field falls back on its own: the person's value if set, else the organization's.
export function effectiveTiming(user: TimingSource, org: OrgTiming): Timing {
  return {
    dayStart: user.dayStart ?? org.dayStart,
    lateAfterMinutes: user.lateAfterMinutes ?? org.lateAfterMinutes,
    workingDays: user.workingDays ?? org.workingDays,
  };
}

// Is this date a working day for the given timing?
export function isWorkingDay(date: Date, timing: Timing): boolean {
  return timing.workingDays.split(",").includes(DAY_CODES[date.getDay()]);
}

// `time` = when the person checked in, `startsAt` = when the session started.
// - Not a working day -> always PRESENT (never LATE).
// - Otherwise the person is on time until (start + lateAfterMinutes).
//   "start" = the later of their day start and the session start, so a lecture
//   at 11:00 is not "late" just because the day started at 09:00.
export function checkinStatus(time: Date, startsAt: Date, timing: Timing): "PRESENT" | "LATE" {
  if (!isWorkingDay(startsAt, timing)) return "PRESENT";

  const [hours, minutes] = timing.dayStart.split(":").map(Number);
  const dayStart = new Date(startsAt);
  dayStart.setHours(hours, minutes, 0, 0);

  const start = dayStart > startsAt ? dayStart : startsAt;
  const lateAt = new Date(start.getTime() + timing.lateAfterMinutes * 60_000);

  return time > lateAt ? "LATE" : "PRESENT";
}
