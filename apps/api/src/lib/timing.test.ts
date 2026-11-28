// Quick check for timing.ts. Run: npx tsx src/lib/timing.test.ts (from apps/api)
import { checkinStatus, effectiveTiming } from "./timing";

const org = { dayStart: "09:00", lateAfterMinutes: 15, workingDays: "MON,TUE,WED,THU,FRI" };
const noCustom = { dayStart: null, lateAfterMinutes: null, workingDays: null };

// 2026-11-25 is a Wednesday, 2026-11-28 is a Saturday (local time)
const at = (day: number, h: number, m: number) => new Date(2026, 10, day, h, m);

const cases: [string, string, string][] = [
  ["on time (09:10, limit 09:15)", checkinStatus(at(25, 9, 10), at(25, 9, 0), effectiveTiming(noCustom, org)), "PRESENT"],
  ["late (09:20, limit 09:15)", checkinStatus(at(25, 9, 20), at(25, 9, 0), effectiveTiming(noCustom, org)), "LATE"],
  [
    "custom timing (night shift 22:00, checks in 22:10)",
    checkinStatus(at(25, 22, 10), at(25, 22, 0), effectiveTiming({ ...noCustom, dayStart: "22:00" }, org)),
    "PRESENT",
  ],
  ["non-working day (Saturday, 12:00)", checkinStatus(at(28, 12, 0), at(28, 9, 0), effectiveTiming(noCustom, org)), "PRESENT"],
];

let failed = 0;
for (const [name, got, want] of cases) {
  const ok = got === want;
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name} -> ${got}`);
}
process.exit(failed ? 1 : 0);
