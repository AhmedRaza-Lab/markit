// Demo history: about 4 weeks of finished sessions for the two seed organizations, so the dashboard, reports,
// register, history and audit log show data. Run after `npm run seed` and `npm run seed:testers`.
// It only ADDS sessions on days that have none. `-- --reset` first deletes the sessions, attendance and scans of
// these two demo organizations (never of any other organization).
import "dotenv/config";
import type { AttendanceSource, AttendanceStatus } from "@prisma/client";
import { audit } from "../src/lib/audit.js";
import { reissueCredential } from "../src/lib/credential.js";
import { addDays, dbDate, isoAt, todayIn, weekdayOf } from "../src/lib/localTime.js";
import { prisma } from "../src/lib/prisma.js";

const ORGS = ["Govt. College, Lahore", "MarkIt Test College"];
const DAYS_BACK = 28;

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
  const orgs = await prisma.organization.findMany({ where: { name: { in: ORGS } } });
  if (orgs.length === 0) throw new Error("Run `npm run seed` first.");
  let created = 0;

  for (const org of orgs) {
    if (process.argv.includes("--reset")) {
      await prisma.attendance.deleteMany({ where: { session: { orgId: org.id } } });
      await prisma.scanEvent.deleteMany({ where: { orgId: org.id } });
      await prisma.session.deleteMany({ where: { orgId: org.id } });
    }
    const today = todayIn(org.timezone);
    const groups = await prisma.group.findMany({
      where: { orgId: org.id, archivedAt: null },
      include: { slots: true, enrollments: { where: { active: true, user: { active: true } }, orderBy: { userId: "asc" } } },
    });

    for (let back = DAYS_BACK; back >= 1; back--) {
      const date = addDays(today, -back);
      for (const group of groups) {
        const slot = group.slots.find((s) => s.weekday === weekdayOf(date) && s.weekday !== 7);
        if (!slot || (await prisma.session.count({ where: { groupId: group.id, date: dbDate(date) } }))) continue;
        const startsAt = isoAt(date, slot.startTime, org.timezone);
        const endsAt = isoAt(date, slot.endTime, org.timezone);
        const teacher = group.enrollments.find((e) => e.role === "MANAGER")?.userId;
        const rows = group.enrollments
          .filter((e) => e.role === "MEMBER")
          .map((e, index) => {
            const poor = index === 2; // one student often skips, so "below 75%" has someone
            const roll = random();
            let status: AttendanceStatus = "PRESENT";
            if (roll > (poor ? 0.6 : 0.95)) status = "ABSENT";
            else if (roll > (poor ? 0.45 : 0.85)) status = "LATE";
            const lateByMin = status === "LATE" ? 6 + Math.floor(random() * 24) : 0;
            const minutes = status === "LATE" ? lateByMin : Math.floor(random() * 10) - 6;
            const came = status !== "ABSENT";
            const source: AttendanceSource = came ? "QR_SCAN" : "AUTO_ABSENT";
            return { userId: e.userId, status, source, lateByMin: came ? lateByMin : null, checkedInAt: came ? new Date(startsAt.getTime() + minutes * 60_000) : null, markedById: came ? teacher : null };
          });
        await prisma.session.create({
          data: {
            orgId: org.id, groupId: group.id, scheduleSlotId: slot.id, date: dbDate(date), startsAt, endsAt,
            status: "ENDED", endedAt: endsAt, startedById: teacher, attendances: { create: rows },
          },
        });
        created++;
      }
    }

    await sampleChanges(org.id);
  }
  console.log(`Demo data: ${created} finished sessions added.`);
}

// A couple of corrections and one reissued card, so the history and the audit log are not empty.
async function sampleChanges(orgId: number) {
  const teacher = await prisma.user.findFirst({ where: { orgId, role: "MANAGER" } });
  if (!teacher || (await prisma.correction.count({ where: { attendance: { session: { orgId } } } }))) return;
  const actor = { orgId, actorType: "USER" as const, actorId: teacher.id, actorName: teacher.name };
  const absent = await prisma.attendance.findMany({
    where: { status: "ABSENT", session: { orgId } }, include: { user: true, session: { include: { group: true } } }, take: 2, orderBy: { id: "desc" },
  });
  for (const a of absent) {
    const reason = "Arrived late after the scan window";
    await prisma.$transaction(async (tx) => {
      await tx.attendance.update({ where: { id: a.id }, data: { status: "PRESENT", source: "MANUAL", markedById: teacher.id, checkedInAt: a.session.startsAt, lateByMin: 0 } });
      await tx.correction.create({ data: { attendanceId: a.id, byId: teacher.id, fromStatus: "ABSENT", toStatus: "PRESENT", toTime: a.session.startsAt, reason } });
      await audit(tx, actor, { action: "CORRECTION", target: `${a.user.name} · ${a.session.group.name}`, before: "Absent", after: "Present", reason });
    });
  }
  const student = await prisma.user.findFirst({ where: { orgId, role: "MEMBER" }, orderBy: { id: "desc" } });
  const admin = await prisma.user.findFirst({ where: { orgId, role: "ADMIN" } });
  if (student && admin) {
    await prisma.$transaction(async (tx) => {
      const card = await reissueCredential(tx, orgId, student.id);
      await audit(tx, { orgId, actorType: "USER", actorId: admin.id, actorName: admin.name }, { action: "CARD_REISSUE", target: student.name, before: `Card v${card.version - 1}`, after: `Card v${card.version}`, reason: "Lost card" });
    });
  }
}

main().finally(() => prisma.$disconnect());
