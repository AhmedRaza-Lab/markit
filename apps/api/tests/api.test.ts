// API tests: run with `npm test` (in apps/api). Each test file makes its own throw-away organization.
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { ensureCredential, tokenFor } from "../src/lib/credential.js";
import { endForgotten } from "../src/lib/autoEnd.js";
import { dbDate, todayIn, weekdayOf, addDays } from "../src/lib/localTime.js";
import { prisma } from "../src/lib/prisma.js";
import { client, dropOrg, makeOrg, startServer } from "./helpers.js";

let srv: Awaited<ReturnType<typeof startServer>>;
let o: Awaited<ReturnType<typeof makeOrg>>;
let o2: Awaited<ReturnType<typeof makeOrg>>; // a second organization, to prove nothing leaks between them

const cardOf = async (orgId: number, userId: number) => {
  const c = await ensureCredential(prisma, orgId, userId);
  return tokenFor(orgId, userId, c.version);
};

before(async () => {
  srv = await startServer();
  o = await makeOrg(12);
  o2 = await makeOrg(12);
});
after(async () => {
  await dropOrg(o.orgId);
  await dropOrg(o2.orgId);
  await srv.stop();
  await prisma.$disconnect();
});

describe("auth", () => {
  it("logs in with email and with ID code, and returns no password hash", async () => {
    const byEmail = await client(srv.base).login(o.admin.email!);
    assert.equal(byEmail.status, 200);
    assert.equal(byEmail.body.user.role, "ADMIN");
    assert.equal(byEmail.body.user.passwordHash, undefined);
    const byCode = await client(srv.base).login(o.students[0].code!);
    assert.equal(byCode.status, 200);
  });

  it("refuses a wrong password with the same message as an unknown user", async () => {
    const wrong = await client(srv.base).login(o.admin.email!, "nope-nope");
    const unknown = await client(srv.base).login(`nobody-${randomUUID()}@test.local`, "nope-nope");
    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.equal(wrong.body.error, unknown.body.error);
  });

  it("refuses requests without a login, or with a forged cookie", async () => {
    assert.equal((await client(srv.base).get("/students")).status, 401);
    const forged = await client(srv.base).get("/students", { cookie: "token=abc.def.ghi" });
    assert.equal(forged.status, 401);
  });

  it("refuses a deactivated user straight away, even with a valid cookie", async () => {
    const c = client(srv.base);
    await c.login(o.students[2].code!);
    assert.equal((await c.get("/auth/me")).status, 200);
    await prisma.user.update({ where: { id: o.students[2].id }, data: { active: false } });
    assert.equal((await c.get("/auth/me")).status, 401);
    await prisma.user.update({ where: { id: o.students[2].id }, data: { active: true } });
  });

  it("sends basic safety headers and hides the server name", async () => {
    const r = await client(srv.base).get("/health");
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
    assert.equal(r.headers.get("x-frame-options"), "DENY");
    assert.equal(r.headers.get("x-powered-by"), null);
  });
});

describe("roles and organizations", () => {
  it("does not let a student open staff pages", async () => {
    const c = client(srv.base);
    await c.login(o.students[0].code!);
    assert.equal((await c.get("/students")).status, 403);
    assert.equal((await c.get("/reports/v2/overview")).status, 403);
  });

  it("does not let a teacher manage a class they don't teach", async () => {
    const c = client(srv.base);
    await c.login(o.teacher.email!);
    assert.equal((await c.post("/sessions", { groupId: o.other.id })).status, 403);
  });

  it("never shows another organization's class (404, not 403)", async () => {
    const c = client(srv.base);
    await c.login(o.admin.email!);
    assert.equal((await c.post("/sessions", { groupId: o2.group.id })).status, 404);
    const list = await c.get("/students?pageSize=500");
    assert.equal(list.status, 200);
    assert.ok(list.body.items.every((s: { id: number }) => s.id !== o2.students[0].id));
  });

  it("checks request bodies (Zod) and answers 400 with the field", async () => {
    const c = client(srv.base);
    await c.login(o.admin.email!);
    const r = await c.post("/sessions", { groupId: "abc" });
    assert.equal(r.status, 400);
    assert.equal(r.body.fields[0].field, "groupId");
  });
});

describe("teacher finds students outside their classes", () => {
  it("returns any active student of the same organization by name or ID", async () => {
    const c = client(srv.base);
    await c.login(o.teacher.email!);
    const r = await c.get(`/students/pick?search=zain-${o.tag}`);
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.map((s: { id: number }) => s.id), [o.outsider.id]);
    assert.deepEqual(Object.keys(r.body[0]).sort(), ["code", "id", "name"]); // only name and ID, nothing private
  });

  it("never returns students of another organization, and needs 2+ letters", async () => {
    const c = client(srv.base);
    await c.login(o.teacher.email!);
    assert.deepEqual((await c.get(`/students/pick?search=zain-${o2.tag}`)).body, []);
    assert.equal((await c.get("/students/pick?search=z")).status, 400);
  });

  it("lets the teacher add that student to their own class", async () => {
    const c = client(srv.base);
    await c.login(o.teacher.email!);
    const r = await c.patch(`/classes/${o.group.id}/enrollments`, { add: [o.outsider.id] });
    assert.equal(r.status, 200);
    assert.equal(r.body.studentCount, 4);
    await c.patch(`/classes/${o.group.id}/enrollments`, { remove: [o.outsider.id] });
  });
});

describe("session, scan and end", () => {
  let sessionId: number;

  it("starts an extra session and scans a student in as Present", async () => {
    const c = client(srv.base);
    await c.login(o.teacher.email!);
    const s = await c.post("/sessions", { groupId: o.group.id });
    assert.equal(s.status, 200);
    assert.equal(s.body.status, "LIVE");
    sessionId = s.body.id;
    const scan = await c.post("/scans", { token: await cardOf(o.orgId, o.students[0].id), sessionId, clientEventId: randomUUID() });
    assert.equal(scan.status, 200);
    assert.equal(scan.body.result, "ACCEPTED");
    assert.equal(scan.body.status, "PRESENT");
  });

  it("answers a second scan of the same card with 'already marked'", async () => {
    const c = client(srv.base);
    await c.login(o.teacher.email!);
    const again = await c.post("/scans", { token: await cardOf(o.orgId, o.students[0].id), sessionId, clientEventId: randomUUID() });
    assert.equal(again.body.result, "DUPLICATE");
  });

  it("says 'not in this class' for a student of another class", async () => {
    const c = client(srv.base);
    await c.login(o.teacher.email!);
    const r = await c.post("/scans", { token: await cardOf(o.orgId, o.outsider.id), sessionId, clientEventId: randomUUID() });
    assert.equal(r.body.result, "WRONG_CLASS");
  });

  it("refuses a second live session for the same class", async () => {
    const c = client(srv.base);
    await c.login(o.teacher.email!);
    assert.equal((await c.post("/sessions", { groupId: o.group.id })).status, 409);
  });

  it("ends the session and marks everyone else Absent", async () => {
    const c = client(srv.base);
    await c.login(o.teacher.email!);
    const r = await c.post(`/sessions/${sessionId}/end`);
    assert.equal(r.status, 200);
    assert.equal(r.body.status, "ENDED");
    assert.deepEqual([r.body.counts.present, r.body.counts.absent], [1, 2]);
    assert.equal((await c.post(`/sessions/${sessionId}/end`)).status, 409); // only once
  });
});

describe("forgotten sessions end by themselves", () => {
  it("ends a live session whose scan window closed, marks Absent, and writes the audit log", async () => {
    const today = todayIn(o.org.timezone);
    // a session from 05:00 to 06:00 local time today; it is about 12:00 there now
    const startsAt = new Date(Date.now() - 7 * 3600_000);
    const endsAt = new Date(Date.now() - 6 * 3600_000);
    const s = await prisma.session.create({ data: { orgId: o.orgId, groupId: o.group.id, date: dbDate(today), startsAt, endsAt, status: "LIVE" } });
    const ended = await endForgotten(o.orgId);
    assert.ok(ended >= 1);
    const after = await prisma.session.findUniqueOrThrow({ where: { id: s.id } });
    assert.equal(after.status, "ENDED");
    assert.equal(await prisma.attendance.count({ where: { sessionId: s.id, status: "ABSENT" } }), 3);
    const log = await prisma.auditLog.findFirst({ where: { orgId: o.orgId, action: "SESSION_AUTO_END" } });
    assert.equal(log?.actorType, "SYSTEM");
  });

  it("leaves a session alone while its window is still open", async () => {
    const today = todayIn(o.org.timezone);
    const s = await prisma.session.create({
      data: { orgId: o.orgId, groupId: o.other.id, date: dbDate(today), startsAt: new Date(Date.now() - 30 * 60_000), endsAt: new Date(Date.now() - 60_000), status: "LIVE" },
    });
    await endForgotten(o.orgId);
    assert.equal((await prisma.session.findUniqueOrThrow({ where: { id: s.id } })).status, "LIVE"); // within the 15-minute grace
    await prisma.session.update({ where: { id: s.id }, data: { status: "ENDED" } });
  });

  it("no longer blocks a new session: the old one ends first", async () => {
    const today = todayIn(o.org.timezone);
    await prisma.session.create({
      data: { orgId: o.orgId, groupId: o.group.id, date: dbDate(today), startsAt: new Date(Date.now() - 4 * 3600_000), endsAt: new Date(Date.now() - 3 * 3600_000), status: "LIVE" },
    });
    const c = client(srv.base);
    await c.login(o.teacher.email!);
    const r = await c.post("/sessions", { groupId: o.group.id });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    await c.post(`/sessions/${r.body.id}/end`);
  });
});

describe("reports and dashboard", () => {
  it("answers every report tab for the admin", async () => {
    const c = client(srv.base);
    await c.login(o.admin.email!);
    for (const type of ["overview", "by-class", "by-student", "late", "absent", "leave"]) {
      const r = await c.get(`/reports/v2/${type}`);
      assert.equal(r.status, 200, `${type}: ${JSON.stringify(r.body)}`);
    }
    const overview = await c.get("/reports/v2/overview");
    assert.ok(overview.body.cards.sessions >= 2);
    const k = overview.body.cards;
    assert.ok(k.present >= 1, "the overview counts Present marks for the status split");
    assert.equal(k.avgRate, Math.round(((k.present + k.late) / (k.present + k.late + k.absent)) * 100));
  });

  it("builds the monthly register and its Excel file", async () => {
    const c = client(srv.base);
    await c.login(o.teacher.email!);
    const month = todayIn(o.org.timezone).slice(0, 7);
    assert.equal((await c.get(`/reports/register-v2?classId=${o.group.id}&month=${month}`)).status, 200);
    const xlsx = await c.get(`/reports/register.xlsx?classId=${o.group.id}&month=${month}`);
    assert.equal(xlsx.status, 200);
    assert.match(xlsx.headers.get("content-type") ?? "", /spreadsheetml/);
  });

  it("loads the staff dashboard", async () => {
    const c = client(srv.base);
    await c.login(o.admin.email!);
    assert.equal((await c.get("/dashboard/v2")).status, 200);
    assert.equal((await c.get("/dashboard/trend")).status, 200);
  });
});

describe("kiosk just before midnight", () => {
  let n: Awaited<ReturnType<typeof makeOrg>>;
  before(async () => {
    n = await makeOrg(23); // it is 23:xx in this organization right now
  });
  after(async () => dropOrg(n.orgId));

  it("checks a student into a class that starts at 00:00 tomorrow, when its window already opened", async () => {
    const today = todayIn(n.org.timezone);
    const tomorrow = addDays(today, 1);
    // class 00:00–01:00 tomorrow, opening 240 minutes before (from 20:00 today)
    await prisma.timingPolicy.update({ where: { scopeType_scopeId_groupId: { scopeType: "ORG", scopeId: n.orgId, groupId: 0 } }, data: { opensBeforeMin: 240 } });
    await prisma.scheduleSlot.create({ data: { orgId: n.orgId, groupId: n.group.id, weekday: weekdayOf(tomorrow), startTime: "00:00", endTime: "01:00" } });
    const r = await client(srv.base).post("/scans", { token: await cardOf(n.orgId, n.students[1].id), deviceKey: n.deviceKey, clientEventId: randomUUID() });
    assert.equal(r.status, 200);
    assert.equal(r.body.result, "ACCEPTED", JSON.stringify(r.body));
    assert.equal(r.body.status, "PRESENT");
    const s = await prisma.session.findFirstOrThrow({ where: { id: r.body.session.id } });
    assert.equal(s.date.toISOString().slice(0, 10), tomorrow);
  });
});
