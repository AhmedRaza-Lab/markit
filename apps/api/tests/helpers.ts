// Test helpers: start the real app on a free port and make a throw-away organization with people and a class.
// Tests talk to the database in .env, but only touch the organizations they create, and delete them afterwards.
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { app } from "../src/app.js";
import { hashKey, newDeviceKey } from "../src/lib/deviceKey.js";
import { addToClass } from "../src/lib/people.js";
import { prisma } from "../src/lib/prisma.js";

export const PASSWORD = "test-pass-123";

export async function startServer() {
  const server: Server = await new Promise((done) => {
    const s = app.listen(0, () => done(s));
  });
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  return { server, base, stop: () => new Promise<void>((done) => server.close(() => done())) };
}

// A tiny client that keeps the login cookie, like a browser does
export function client(base: string) {
  let cookie = "";
  async function call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const res = await fetch(base + path, {
      method,
      headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const text = await res.text();
    let json: any = text;
    try { json = JSON.parse(text); } catch { /* not JSON, e.g. an Excel file */ }
    return { status: res.status, body: json, headers: res.headers };
  }
  return {
    get: (p: string, h?: Record<string, string>) => call("GET", p, undefined, h),
    post: (p: string, b?: unknown, h?: Record<string, string>) => call("POST", p, b ?? {}, h),
    patch: (p: string, b?: unknown) => call("PATCH", p, b ?? {}),
    login: (identifier: string, password = PASSWORD) => call("POST", "/auth/login", { identifier, password }),
  };
}

// An organization in a time zone where the local hour is `localHour` right now (Etc/GMT zones are whole hours).
export async function makeOrg(localHour = 12) {
  let offset = (localHour - new Date().getUTCHours() + 24) % 24; // hours ahead of UTC
  if (offset > 14) offset -= 24;
  const timezone = offset === 0 ? "Etc/GMT" : `Etc/GMT${offset > 0 ? "-" : "+"}${Math.abs(offset)}`; // Etc signs are reversed
  const tag = randomUUID().slice(0, 8);
  const org = await prisma.organization.create({ data: { name: `test ${tag}`, type: "COLLEGE", timezone, onboardedAt: new Date() } });
  const orgId = org.id;
  const hash = await bcrypt.hash(PASSWORD, 4);
  const user = (name: string, role: "ADMIN" | "MANAGER" | "MEMBER") =>
    prisma.user.create({ data: { orgId, name, role, code: `${name}-${tag}`, email: role === "MEMBER" ? null : `${name}-${tag}@test.local`, passwordHash: hash } });
  const admin = await user("admin", "ADMIN");
  const teacher = await user("teacher", "MANAGER");
  const students = [await user("amna", "MEMBER"), await user("bilal", "MEMBER"), await user("sara", "MEMBER")];
  const outsider = await user("zain", "MEMBER"); // in another class that the teacher does not teach
  const group = await prisma.group.create({ data: { orgId, name: `Class ${tag}`, rules: { kiosk: true } } });
  const other = await prisma.group.create({ data: { orgId, name: `Other ${tag}`, rules: { kiosk: true } } });
  await prisma.$transaction(async (tx) => {
    await addToClass(tx, teacher.id, group.id, "MANAGER");
    for (const s of students) await addToClass(tx, s.id, group.id, "MEMBER");
    await addToClass(tx, outsider.id, other.id, "MEMBER");
  });
  await prisma.timingPolicy.create({
    data: { orgId, scopeType: "ORG", scopeId: orgId, graceMin: 5, lateCutoffMin: 30, opensBeforeMin: 15, closesAfterEndMin: 0, workingDays: "MON,TUE,WED,THU,FRI,SAT,SUN" },
  });
  const deviceKey = newDeviceKey();
  const device = await prisma.device.create({ data: { orgId, name: "Gate", kind: "KIOSK", keyHash: hashKey(deviceKey) } });
  return { org, orgId, tag, admin, teacher, students, outsider, group, other, device, deviceKey };
}

export async function dropOrg(orgId: number) {
  await prisma.auditLog.deleteMany({ where: { orgId } });
  await prisma.scanEvent.deleteMany({ where: { orgId } });
  await prisma.correction.deleteMany({ where: { attendance: { session: { orgId } } } });
  await prisma.attendance.deleteMany({ where: { session: { orgId } } });
  await prisma.session.deleteMany({ where: { orgId } });
  await prisma.scheduleSlot.deleteMany({ where: { orgId } });
  await prisma.timingPolicy.deleteMany({ where: { orgId } });
  await prisma.device.deleteMany({ where: { orgId } });
  await prisma.enrollment.deleteMany({ where: { group: { orgId } } });
  await prisma.group.deleteMany({ where: { orgId } });
  await prisma.department.deleteMany({ where: { orgId } });
  await prisma.leaveRequest.deleteMany({ where: { user: { orgId } } });
  await prisma.credential.deleteMany({ where: { orgId } });
  await prisma.user.deleteMany({ where: { orgId } });
  await prisma.organization.delete({ where: { id: orgId } });
}
