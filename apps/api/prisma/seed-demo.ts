// Demo history: about one month of finished sessions for both seed classes, so the dashboard,
// registers and Excel export have real-looking numbers for the demo video.
// Run `npm run seed` first, then `npm run seed:demo` (in apps/api or the repo root).
// It refuses to run if sessions already exist. `npm run seed:demo -- --reset` deletes ALL sessions,
// attendance and leave requests first, then fills the demo data again.
import "dotenv/config";
import { PrismaClient, type AttendanceStatus } from "@prisma/client";

const prisma = new PrismaClient();
const DAYS_BACK = 30;
const DAY_CODES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

// Small seeded random generator: the same numbers every run, so the demo always looks the same.
function makeRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function main() {
  const random = makeRandom(2026);

  if (process.argv.includes("--reset")) {
    await prisma.attendance.deleteMany();
    await prisma.leaveRequest.deleteMany();
    await prisma.session.deleteMany();
    console.log("Old sessions, attendance and leave requests deleted.");
  } else if ((await prisma.session.count()) > 0) {
    console.log("Sessions already exist. Run `npm run seed:demo -- --reset` to replace them with the demo data.");
    return;
  }

  const org = await prisma.organization.findFirstOrThrow({ where: { name: "Govt. College, Lahore" } });
  const teacher = await prisma.user.findFirstOrThrow({ where: { orgId: org.id, role: "MANAGER" } });
  const groups = await prisma.group.findMany({
    where: { orgId: org.id },
    include: { memberships: { where: { isManager: false }, include: { user: true }, orderBy: { userId: "asc" } } },
  });
  if (groups.length === 0) throw new Error("No classes found. Run `npm run seed` first.");

  const workingDays = org.workingDays.split(",");
  const [h, m] = org.dayStart.split(":").map(Number);
  const methods = ["QR", "CODE", "KIOSK"] as const;
  const classCode = () => Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(random() * 32)]).join("");

  let sessions = 0;
  for (let back = DAYS_BACK; back >= 1; back--) {
    const day = new Date();
    day.setDate(day.getDate() - back);
    if (!workingDays.includes(DAY_CODES[day.getDay()])) continue;

    const startsAt = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
    for (const group of groups) {
      const rows: { userId: number; status: AttendanceStatus; method: "QR" | "CODE" | "KIOSK" | "MANUAL"; checkedInAt: Date | null }[] = [];
      group.memberships.forEach(({ user }, index) => {
        // The 3rd student of each class often skips (so the register shows a "Short" badge)
        const poor = index === 2;
        const roll = random();
        let status: AttendanceStatus = "PRESENT";
        if (roll > (poor ? 0.6 : 0.95)) status = "ABSENT";
        else if (roll > (poor ? 0.45 : 0.87)) status = "LATE";

        const minutes = status === "LATE" ? 16 + Math.floor(random() * 25) : Math.floor(random() * 11);
        rows.push({
          userId: user.id,
          status,
          method: status === "ABSENT" ? "MANUAL" : methods[Math.floor(random() * 3)],
          checkedInAt: status === "ABSENT" ? null : new Date(startsAt.getTime() + minutes * 60_000),
        });
      });

      await prisma.session.create({
        data: {
          groupId: group.id,
          startedById: teacher.id,
          startsAt,
          endsAt: new Date(startsAt.getTime() + 60 * 60_000),
          classCode: classCode(),
          status: "ENDED",
          attendances: { create: rows },
        },
      });
      sessions++;
    }
  }

  // Leave requests: one approved (its ABSENT days become LEAVE), one pending, one rejected
  const first = groups[0].memberships;
  const week = (back: number) => {
    const d = new Date();
    d.setDate(d.getDate() - back);
    return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  };
  if (first.length >= 2) {
    const approved = await prisma.leaveRequest.create({
      data: { userId: first[1].userId, type: "SICK", fromDate: week(12), toDate: week(10), reason: "Fever", status: "APPROVED", reviewedById: teacher.id },
    });
    // Same rule as approving in the app: ABSENT rows inside the dates become LEAVE
    const from = new Date(approved.fromDate.getUTCFullYear(), approved.fromDate.getUTCMonth(), approved.fromDate.getUTCDate());
    const until = new Date(approved.toDate.getUTCFullYear(), approved.toDate.getUTCMonth(), approved.toDate.getUTCDate() + 1);
    await prisma.attendance.updateMany({
      where: { userId: approved.userId, status: "ABSENT", session: { startsAt: { gte: from, lt: until } } },
      data: { status: "LEAVE" },
    });
  }
  if (first.length >= 3) {
    await prisma.leaveRequest.create({
      data: { userId: first[2].userId, type: "CASUAL", fromDate: week(-2), toDate: week(-3), reason: "Family function", status: "PENDING" },
    });
  }
  if (first.length >= 4) {
    await prisma.leaveRequest.create({
      data: { userId: first[3].userId, type: "OTHER", fromDate: week(20), toDate: week(20), reason: "Personal work", status: "REJECTED", reviewedById: teacher.id },
    });
  }

  console.log(`Demo data created: ${sessions} finished sessions + 3 leave requests.`);
}

main().finally(() => prisma.$disconnect());
