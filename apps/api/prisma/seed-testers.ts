// Test accounts for hand testing. Run with `npm run seed:testers` (in apps/api or the repo root).
// Makes a separate, ALREADY ONBOARDED organization, so the admin goes straight to the dashboard
// (the main seed org stays not-onboarded for testing onboarding). Safe to run many times.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const PASSWORD = "password123"; // same shared password as the main seed; local test data only
const ORG_NAME = "MarkIt Test College";

async function main() {
  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  // Organization, onboarded so no setup screen appears
  let org = await prisma.organization.findFirst({ where: { name: ORG_NAME } });
  if (!org) {
    org = await prisma.organization.create({
      data: { name: ORG_NAME, type: "COLLEGE", dayStart: "09:00", lateAfterMinutes: 15, workingDays: "MON,TUE,WED,THU,FRI", onboardedAt: new Date() },
    });
  }

  // Admin and teacher (by email), students (by ID code). Created only if missing.
  const staff = async (name: string, email: string, role: "ADMIN" | "MANAGER") =>
    (await prisma.user.findUnique({ where: { email } })) ??
    (await prisma.user.create({ data: { orgId: org.id, name, email, passwordHash, role } }));

  await staff("Test Admin", "test.admin@markit.local", "ADMIN");
  const teacher = await staff("Test Teacher", "test.teacher@markit.local", "MANAGER");

  const students = []
  for (const [code, name] of [["TEST-001", "Test Student"], ["TEST-002", "Sara Ahmed"], ["TEST-003", "Bilal Khan"]]) {
    students.push(
      (await prisma.user.findUnique({ where: { orgId_code: { orgId: org.id, code } } })) ??
        (await prisma.user.create({ data: { orgId: org.id, name, code, passwordHash, role: "MEMBER" } })),
    );
  }

  // One class with the teacher as manager and the 3 students
  const group =
    (await prisma.group.findFirst({ where: { orgId: org.id, name: "Test Class" } })) ??
    (await prisma.group.create({ data: { orgId: org.id, name: "Test Class", department: "Computer Science" } }));
  for (const p of [{ userId: teacher.id, isManager: true }, ...students.map((s) => ({ userId: s.id, isManager: false }))]) {
    await prisma.membership.upsert({
      where: { userId_groupId: { userId: p.userId, groupId: group.id } },
      update: { isManager: p.isManager },
      create: { userId: p.userId, groupId: group.id, isManager: p.isManager },
    });
  }

  console.log(`Test accounts in "${ORG_NAME}" (password for all: ${PASSWORD}):`);
  console.log("  Admin:   test.admin@markit.local");
  console.log("  Teacher: test.teacher@markit.local");
  console.log("  Student: TEST-001  (also TEST-002, TEST-003)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
