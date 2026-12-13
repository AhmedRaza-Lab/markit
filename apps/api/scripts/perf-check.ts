// Run with:  npx tsx scripts/perf-check.ts        (in apps/api; add --keep to leave the big test school in place)
// Builds a throw-away "big school" (1,500 students, 40 classes, ~3 months of finished sessions), then times the
// main pages' API calls. It only touches its own organization and deletes it at the end (unless --keep).
import "dotenv/config";
import bcrypt from "bcryptjs";
import { addDays, dbDate, isoAt, todayIn, weekdayOf } from "../src/lib/localTime.js";
import { prisma } from "../src/lib/prisma.js";
import { client, dropOrg, startServer } from "../tests/helpers.js";

const NAME = "perf-check big school";
const STUDENTS = 1500, CLASSES = 40, PER_CLASS = 40, DAYS = 90;
const keep = process.argv.includes("--keep");

async function build() {
  const old = await prisma.organization.findFirst({ where: { name: NAME } });
  if (old) return old;
  const tz = "Asia/Karachi";
  const org = await prisma.organization.create({ data: { name: NAME, type: "COLLEGE", timezone: tz, onboardedAt: new Date() } });
  const orgId = org.id;
  const hash = await bcrypt.hash("password123", 4);
  await prisma.user.createMany({ data: [
    { orgId, name: "Perf Admin", email: "perf.admin@markit.local", code: "PA", role: "ADMIN", passwordHash: hash },
    ...Array.from({ length: CLASSES }, (_, i) => ({ orgId, name: `Teacher ${i}`, email: `perf.t${i}@markit.local`, code: `PT${i}`, role: "MANAGER" as const, passwordHash: hash })),
    ...Array.from({ length: STUDENTS }, (_, i) => ({ orgId, name: `Student ${String(i).padStart(4, "0")}`, code: `PS-${i}`, role: "MEMBER" as const, passwordHash: hash })),
  ] });
  const users = await prisma.user.findMany({ where: { orgId }, orderBy: { id: "asc" } });
  const teachers = users.filter((u) => u.role === "MANAGER");
  const students = users.filter((u) => u.role === "MEMBER");
  await prisma.timingPolicy.create({ data: { orgId, scopeType: "ORG", scopeId: orgId, graceMin: 5, lateCutoffMin: 30, workingDays: "MON,TUE,WED,THU,FRI" } });
  await prisma.group.createMany({ data: Array.from({ length: CLASSES }, (_, i) => ({ orgId, name: `Class ${i}`, rules: { kiosk: true } })) });
  const groups = await prisma.group.findMany({ where: { orgId }, orderBy: { id: "asc" } });
  const enroll: { userId: number; groupId: number; role: "MEMBER" | "MANAGER" }[] = [];
  groups.forEach((g, gi) => {
    enroll.push({ userId: teachers[gi].id, groupId: g.id, role: "MANAGER" });
    for (let k = 0; k < PER_CLASS; k++) enroll.push({ userId: students[(gi * PER_CLASS + k) % STUDENTS].id, groupId: g.id, role: "MEMBER" });
  });
  await prisma.enrollment.createMany({ data: enroll, skipDuplicates: true });
  for (const g of groups) for (let wd = 1; wd <= 5; wd++) await prisma.scheduleSlot.create({ data: { orgId, groupId: g.id, weekday: wd, startTime: "09:00", endTime: "10:00" } });
  const today = todayIn(tz);
  for (let d = DAYS; d >= 1; d--) {
    const date = addDays(today, -d);
    if (weekdayOf(date) > 5) continue;
    await prisma.session.createMany({ data: groups.map((g) => ({ orgId, groupId: g.id, date: dbDate(date), startsAt: isoAt(date, "09:00", tz), endsAt: isoAt(date, "10:00", tz), status: "ENDED" as const })) });
  }
  const sessions = await prisma.session.findMany({ where: { orgId }, select: { id: true, groupId: true, startsAt: true } });
  const members = new Map<number, number[]>();
  for (const e of enroll) if (e.role === "MEMBER") members.set(e.groupId, [...(members.get(e.groupId) ?? []), e.userId]);
  let rows: any[] = [];
  let n = 0;
  for (const s of sessions) {
    for (const userId of members.get(s.groupId)!) {
      const r = (n++ * 7919) % 100;
      const status = r < 78 ? "PRESENT" : r < 88 ? "LATE" : r < 97 ? "ABSENT" : "LEAVE";
      rows.push({ sessionId: s.id, userId, status, source: status === "ABSENT" ? "AUTO_ABSENT" : "QR_SCAN", checkedInAt: status === "PRESENT" || status === "LATE" ? s.startsAt : null, lateByMin: status === "LATE" ? 10 + (r % 20) : null });
      if (rows.length >= 5000) { await prisma.attendance.createMany({ data: rows }); rows = []; }
    }
  }
  if (rows.length) await prisma.attendance.createMany({ data: rows });
  console.log(`Built: ${students.length} students, ${groups.length} classes, ${sessions.length} sessions, ${await prisma.attendance.count({ where: { session: { orgId } } })} records`);
  return org;
}

async function main() {
  const org = await build();
  const srv = await startServer();
  const admin = client(srv.base);
  await admin.login("perf.admin@markit.local", "password123");
  const teacher = client(srv.base);
  await teacher.login("perf.t0@markit.local", "password123");
  const student = client(srv.base);
  await student.login("PS-0", "password123");
  const group = await prisma.group.findFirstOrThrow({ where: { orgId: org.id }, orderBy: { id: "asc" } });
  const today = todayIn(org.timezone);
  const oneSession = await prisma.session.findFirstOrThrow({ where: { groupId: group.id, status: "ENDED" }, orderBy: { startsAt: "desc" } });
  const from = addDays(today, -90);
  const calls: [string, ReturnType<typeof client>, string][] = [
    ["Students page (25 rows)", admin, "/students?pageSize=25"],
    ["Students sorted by rate", admin, "/students?pageSize=25&sort=rate:asc"],
    ["Dashboard", admin, "/dashboard/v2"],
    ["Dashboard trend", admin, "/dashboard/trend"],
    ["Today's sessions", admin, "/sessions/today"],
    ["Classes list", admin, "/classes"],
    ["Class students tab", admin, `/classes/${group.id}/enrollments`],
    ["Class sessions tab", admin, `/classes/${group.id}/sessions`],
    ["Attendance sessions", admin, `/attendance/sessions?from=${from}&to=${today}`],
    ["Session records", admin, `/attendance/records?sessionId=${oneSession.id}`],
    ["Teachers", admin, "/teachers"],
    ["Report overview (90 days)", admin, `/reports/v2/overview?from=${from}&to=${today}`],
    ["Report by class (90 days)", admin, `/reports/v2/by-class?from=${from}&to=${today}`],
    ["Report by student (90 days)", admin, `/reports/v2/by-student?from=${from}&to=${today}`],
    ["Report late (90 days)", admin, `/reports/v2/late?from=${from}&to=${today}`],
    ["Report absent (90 days)", admin, `/reports/v2/absent?from=${from}&to=${today}`],
    ["Report leave (90 days)", admin, `/reports/v2/leave?from=${from}&to=${today}`],
    ["Monthly register", admin, `/reports/register-v2?classId=${group.id}&month=${today.slice(0, 7)}`],
    ["Teacher dashboard", teacher, "/dashboard/v2"],
    ["Student history", student, `/me/records?from=${from}&to=${today}`],
  ];
  console.log("\nms (median of 3)  call");
  for (const [label, c, path] of calls) {
    const times: number[] = [];
    let status = 0;
    for (let i = 0; i < 3; i++) {
      const t0 = performance.now();
      status = (await c.get(path)).status;
      times.push(performance.now() - t0);
    }
    times.sort((a, b) => a - b);
    console.log(`${times[1].toFixed(0).padStart(8)}  ${label}${status === 200 ? "" : `  (HTTP ${status})`}`);
  }
  await srv.stop();
  if (!keep) await dropOrg(org.id);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
