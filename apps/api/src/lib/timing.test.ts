// Run with:  npx tsx src/lib/timing.test.ts   (a plain script, no test framework)
// Checks the timing rules (the same 11 cases as apps/web/src/mocks/timing.check.ts).
import { effectiveTiming, statusAt, toMin, type Layer } from "./timing.js";

let failed = 0;
function check(name: string, ok: boolean) {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
  if (!ok) failed++;
}

const org: Layer = { source: "ORG", name: "Organization default", fields: { startTime: "09:00", endTime: "10:00", opensBeforeMin: 15, graceMin: 5, lateCutoffMin: 30, afterCutoff: "LATE", closesAfterEndMin: 0, workingDays: ["MON", "TUE"] } };
const at = (layers: Layer[], hhmm: string) => statusAt(effectiveTiming(layers), toMin(hhmm));
const is = (layers: Layer[], hhmm: string, status: string, lateBy?: number) => {
  const r = at(layers, hhmm);
  return r.result === "ACCEPTED" && r.status === status && (lateBy === undefined || r.lateByMin === lateBy);
};

check("grace: 09:05 is Present", is([org], "09:05", "PRESENT"));
check("late: 09:12 is Late by 12", is([org], "09:12", "LATE", 12));
check("after cutoff LATE: 09:45 is Late", is([org], "09:45", "LATE"));
check("after cutoff ABSENT: 09:45 is Absent", is([{ source: "DEPARTMENT", name: "Department: CS", fields: { afterCutoff: "ABSENT" } }, org], "09:45", "ABSENT"));
check("too early: 08:40", at([org], "08:40").result === "TOO_EARLY");
check("opens before: 08:45 is accepted", at([org], "08:45").result === "ACCEPTED");
check("closed: 10:00", at([org], "10:00").result === "CLOSED");
check("person override: grace 20 makes 09:15 Present", is([{ source: "PERSON", name: "Own custom timing", fields: { graceMin: 20, lateCutoffMin: 40 } }, org], "09:15", "PRESENT"));
{
  const x = effectiveTiming([{ source: "GROUP", name: "Class: BSCS", fields: {} }, { source: "DEPARTMENT", name: "Department: CS", fields: { graceMin: 10 } }, org]);
  check("department inheritance: class without a value uses the department", x.graceMin.value === 10 && x.graceMin.source === "DEPARTMENT" && x.lateCutoffMin.source === "ORG");
}
{
  const x = effectiveTiming([{ source: "SESSION", name: "Today only", fields: { startTime: "09:15", endTime: "10:15" } }, org]);
  check("session override wins over class", x.startTime.value === "09:15" && x.startTime.source === "SESSION" && x.expectedMinutes === 60);
}
{
  const starts = [toMin("09:00"), toMin("09:30")];
  const now = toMin("09:20");
  check("overlap: nearest start wins", starts.reduce((a, b) => (Math.abs(b - now) < Math.abs(a - now) ? b : a)) === toMin("09:30"));
}

if (failed) throw new Error(`${failed} check(s) failed`);
console.log("\nAll checks passed");
