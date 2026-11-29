// Small "create only if missing" helpers shared by the seed scripts.
import type { Role } from "@prisma/client";
import { ensureCredential } from "../src/lib/credential.js";
import { hashKey } from "../src/lib/deviceKey.js";
import { addToClass } from "../src/lib/people.js";
import { prisma } from "../src/lib/prisma.js";

export const ALL_DAYS = "MON,TUE,WED,THU,FRI,SAT,SUN";

export async function orgTiming(orgId: number, startTime = "09:00") {
  const where = { scopeType: "ORG" as const, scopeId: orgId, groupId: 0 };
  await prisma.timingPolicy.upsert({
    where: { scopeType_scopeId_groupId: where },
    update: {},
    create: {
      orgId, ...where, startTime, endTime: "17:00", opensBeforeMin: 15, graceMin: 5, lateCutoffMin: 30,
      afterCutoff: "LATE", closesAfterEndMin: 0, workingDays: "MON,TUE,WED,THU,FRI",
    },
  });
}

// A person, found by email (staff) or ID code, with a QR card
export async function person(orgId: number, passwordHash: string, role: Role, name: string, login: { email?: string; code?: string }) {
  const found = login.email
    ? await prisma.user.findUnique({ where: { email: login.email } })
    : await prisma.user.findUnique({ where: { orgId_code: { orgId, code: login.code! } } });
  const user = found ?? (await prisma.user.create({ data: { orgId, name, role, passwordHash, ...login } }));
  await ensureCredential(prisma, user.orgId, user.id);
  return user;
}

export async function department(orgId: number, name: string) {
  return prisma.department.upsert({ where: { orgId_name: { orgId, name } }, update: {}, create: { orgId, name } });
}

// A class with its teacher and students
export async function classWith(orgId: number, name: string, departmentId: number, teacherId: number, studentIds: number[]) {
  const group = await prisma.group.upsert({
    where: { orgId_name: { orgId, name } },
    update: {},
    create: { orgId, name, departmentId },
  });
  await prisma.$transaction(async (tx) => {
    await addToClass(tx, teacherId, group.id, "MANAGER");
    for (const id of studentIds) await addToClass(tx, id, group.id, "MEMBER");
  });
  return group;
}

// Class timing that allows every day (so weekend slots appear too)
export async function allDays(orgId: number, groupId: number) {
  const where = { scopeType: "GROUP" as const, scopeId: groupId, groupId: 0 };
  await prisma.timingPolicy.upsert({
    where: { scopeType_scopeId_groupId: where },
    update: { workingDays: ALL_DAYS },
    create: { orgId, ...where, workingDays: ALL_DAYS },
  });
}

// Weekly slots, only if the class has none yet
export async function weekly(orgId: number, groupId: number, weekdays: number[], startTime: string, endTime: string, room?: string) {
  if (await prisma.scheduleSlot.count({ where: { groupId } })) return;
  await prisma.scheduleSlot.createMany({ data: weekdays.map((weekday) => ({ orgId, groupId, weekday, startTime, endTime, room })) });
}

// A kiosk with a FIXED key. For local development only; real devices get a random key in Settings → Devices.
export async function demoKiosk(orgId: number, name: string, key: string) {
  await prisma.device.upsert({
    where: { keyHash: hashKey(key) },
    update: {},
    create: { orgId, name, kind: "KIOSK", place: "Main gate", keyHash: hashKey(key) },
  });
}
