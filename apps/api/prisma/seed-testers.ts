// Test accounts for hand testing. Run with `npm run seed:testers` (in apps/api or the repo root).
// A separate, ALREADY ONBOARDED organization, so the admin goes straight to the dashboard.
// "Test Class" gets a slot EVERY DAY around the current hour, so scanning can be tested at any time:
// run this script again later to move the slot to the new "now". Safe to run many times.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { dbDate, hhmmIn, todayIn } from "../src/lib/localTime.js";
import { prisma } from "../src/lib/prisma.js";
import { allDays, classWith, demoKiosk, department, orgTiming, person, weekly } from "./seed-helpers.js";

const PASSWORD = "password123"; // same shared password as the main seed; local test data only
const ORG_NAME = "MarkIt Test College";
const KIOSK_KEY = "dk_test_gate_2026"; // local test only

async function main() {
  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  const org =
    (await prisma.organization.findFirst({ where: { name: ORG_NAME } })) ??
    (await prisma.organization.create({ data: { name: ORG_NAME, type: "COLLEGE", onboardedAt: new Date() } }));
  await orgTiming(org.id);

  await person(org.id, passwordHash, "ADMIN", "Test Admin", { email: "test.admin@markit.local" });
  const teacher = await person(org.id, passwordHash, "MANAGER", "Test Teacher", { email: "test.teacher@markit.local" });
  const students: Awaited<ReturnType<typeof person>>[] = [];
  for (const [code, name] of [["TEST-001", "Test Student"], ["TEST-002", "Sara Ahmed"], ["TEST-003", "Bilal Khan"], ["TEST-004", "Hina Malik"], ["TEST-005", "Omar Farooq"]]) {
    students.push(await person(org.id, passwordHash, "MEMBER", name, { code }));
  }

  const cs = await department(org.id, "Computer Science");
  const main = await classWith(org.id, "Test Class", cs.id, teacher.id, students.slice(0, 4).map((s) => s.id));
  const other = await classWith(org.id, "Other Class", cs.id, teacher.id, [students[4].id]);
  await allDays(org.id, main.id);
  await allDays(org.id, other.id);
  await weekly(org.id, other.id, [1, 2, 3, 4, 5], "08:00", "09:00", "Room 12");

  // Move the Test Class slot to the current hour (start of this hour, two hours long)
  const hour = Math.min(Number(hhmmIn(new Date(), org.timezone).slice(0, 2)), 21);
  const startTime = `${String(hour).padStart(2, "0")}:00`;
  const endTime = `${String(hour + 2).padStart(2, "0")}:00`;
  await prisma.session.deleteMany({ where: { groupId: main.id, date: dbDate(todayIn(org.timezone)), status: "SCHEDULED", attendances: { none: {} } } });
  await prisma.scheduleSlot.deleteMany({ where: { groupId: main.id } });
  await weekly(org.id, main.id, [1, 2, 3, 4, 5, 6, 7], startTime, endTime, "Room 1");

  await demoKiosk(org.id, "Test kiosk", KIOSK_KEY);

  console.log(`Test accounts in "${ORG_NAME}" (password for all: ${PASSWORD}):`);
  console.log("  Admin:   test.admin@markit.local");
  console.log("  Teacher: test.teacher@markit.local");
  console.log("  Student: TEST-001  (TEST-002 to TEST-004 are in Test Class, TEST-005 is in Other Class)");
  console.log(`  Test Class meets every day ${startTime}–${endTime} (run again to move it to "now").`);
  console.log(`  Kiosk key (dev only): ${KIOSK_KEY}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
