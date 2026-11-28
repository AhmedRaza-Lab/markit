// Seed script: fills the database with demo data. Run with `npm run seed` (in apps/api or the repo root).
// There is no public signup, so this is how the first ADMIN is created.
// Safe to run many times: each part (organization, users, groups) checks first and only creates what is missing.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DEV_PASSWORD = "password123"; // local demo data only
const ORG_NAME = "Govt. College, Lahore";

const studentCode = (n: number) => `BSCS-21-${String(n).padStart(3, "0")}`;

async function main() {
  const passwordHash = await bcrypt.hash(DEV_PASSWORD, 10);

  // Part 1: organization (left not-onboarded: onboardedAt stays empty)
  let org = await prisma.organization.findFirst({ where: { name: ORG_NAME } });
  if (!org) org = await prisma.organization.create({ data: { name: ORG_NAME, type: "COLLEGE" } });

  // Part 2: users. Find by email (staff) or by roll number (students), create only if missing.
  const findOrCreateStaff = async (name: string, email: string, role: "ADMIN" | "MANAGER") =>
    (await prisma.user.findUnique({ where: { email } })) ??
    (await prisma.user.create({ data: { orgId: org.id, name, email, passwordHash, role } }));

  await findOrCreateStaff("College Admin", "admin@markit.local", "ADMIN");
  const teacher = await findOrCreateStaff("Ayesha Khan", "teacher@markit.local", "MANAGER");

  const students = [];
  for (let n = 1; n <= 10; n++) {
    const code = studentCode(n);
    const student =
      (await prisma.user.findUnique({ where: { orgId_code: { orgId: org.id, code } } })) ??
      (await prisma.user.create({
        data: { orgId: org.id, name: `Student ${n}`, code, passwordHash, role: "MEMBER" },
      }));
    students.push(student);
  }

  // Student 10 works a different shift: custom timing (ADR-006). Other students stay empty = use the org's.
  await prisma.user.update({
    where: { id: students[9].id },
    data: { dayStart: "13:00", lateAfterMinutes: 10, workingDays: "MON,TUE,WED,THU,FRI,SAT" },
  });

  // Part 3: groups + memberships. Class A = students 1-5, class B = students 6-10, teacher manages both.
  const classes = [
    { name: "BSCS 5th – A", members: students.slice(0, 5) },
    { name: "BSCS 5th – B", members: students.slice(5, 10) },
  ];
  for (const c of classes) {
    const group =
      (await prisma.group.findFirst({ where: { orgId: org.id, name: c.name } })) ??
      (await prisma.group.create({ data: { orgId: org.id, name: c.name, department: "Computer Science" } }));

    const people = [
      { userId: teacher.id, isManager: true },
      ...c.members.map((s) => ({ userId: s.id, isManager: false })),
    ];
    for (const p of people) {
      await prisma.membership.upsert({
        where: { userId_groupId: { userId: p.userId, groupId: group.id } },
        update: { isManager: p.isManager },
        create: { userId: p.userId, groupId: group.id, isManager: p.isManager },
      });
    }
  }

  console.log(`Seed done for "${ORG_NAME}": 1 admin, 1 teacher, 10 students, 2 classes.`);
  console.log(`  Admin:   admin@markit.local / ${DEV_PASSWORD}`);
  console.log(`  Teacher: teacher@markit.local / ${DEV_PASSWORD}`);
  console.log(`  Student: ${studentCode(1)} / ${DEV_PASSWORD}  (${studentCode(10)} has a custom timing)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
