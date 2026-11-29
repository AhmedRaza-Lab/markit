// Seed script: fills the database with demo data. Run with `npm run seed` (in apps/api or the repo root).
// There is no public signup, so this is how the first ADMIN is created.
// Safe to run many times: it only creates what is missing.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma.js";
import { setPersonTiming } from "../src/lib/people.js";
import { allDays, classWith, demoKiosk, department, orgTiming, person, weekly } from "./seed-helpers.js";

const DEV_PASSWORD = "password123"; // local demo data only
const ORG_NAME = "Govt. College, Lahore";
const KIOSK_KEY = "dk_demo_main_gate_2026"; // local demo only

const studentCode = (n: number) => `BSCS-21-${String(n).padStart(3, "0")}`;

async function main() {
  const passwordHash = await bcrypt.hash(DEV_PASSWORD, 10);

  // Organization (left not-onboarded, so the first admin login shows the setup screens)
  const org =
    (await prisma.organization.findFirst({ where: { name: ORG_NAME } })) ??
    (await prisma.organization.create({ data: { name: ORG_NAME, type: "COLLEGE" } }));
  await orgTiming(org.id);

  await person(org.id, passwordHash, "ADMIN", "College Admin", { email: "admin@markit.local" });
  const teacher = await person(org.id, passwordHash, "MANAGER", "Ayesha Khan", { email: "teacher@markit.local" });

  const students: Awaited<ReturnType<typeof person>>[] = [];
  for (let n = 1; n <= 10; n++) students.push(await person(org.id, passwordHash, "MEMBER", `Student ${n}`, { code: studentCode(n) }));

  // Student 10 works a different shift: custom timing (ADR-006)
  await prisma.$transaction((tx) => setPersonTiming(tx, org.id, students[9].id, { startTime: "13:00", graceMin: 10 }));

  const cs = await department(org.id, "Computer Science");
  await department(org.id, "Business Administration");

  const classA = await classWith(org.id, "BSCS 5th – A", cs.id, teacher.id, students.slice(0, 5).map((s) => s.id));
  const classB = await classWith(org.id, "BSCS 5th – B", cs.id, teacher.id, students.slice(5).map((s) => s.id));
  for (const [group, start, end] of [[classA, "09:00", "10:00"], [classB, "10:30", "11:30"]] as const) {
    await allDays(org.id, group.id);
    await weekly(org.id, group.id, [1, 2, 3, 4, 5, 6], start, end);
  }

  await demoKiosk(org.id, "Main gate kiosk", KIOSK_KEY);

  console.log(`Seed done for "${ORG_NAME}": 1 admin, 1 teacher, 10 students, 2 classes with weekly slots.`);
  console.log(`  Admin:   admin@markit.local / ${DEV_PASSWORD}`);
  console.log(`  Teacher: teacher@markit.local / ${DEV_PASSWORD}`);
  console.log(`  Student: ${studentCode(1)} / ${DEV_PASSWORD}  (${studentCode(10)} has a custom timing)`);
  console.log(`  Kiosk key (dev only): ${KIOSK_KEY}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
