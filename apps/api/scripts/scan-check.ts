// Run with:  npx tsx scripts/scan-check.ts   (in apps/api)
// Makes a tiny throw-away organization, checks every scan result, the retry rule and the kiosk undo window,
// then deletes everything it made. It never touches other organizations.
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { reissueCredential, ensureCredential, tokenFor } from "../src/lib/credential.js";
import { hashKey, newDeviceKey } from "../src/lib/deviceKey.js";
import { dbDate, hhmmIn, isoAt, todayIn } from "../src/lib/localTime.js";
import { addToClass } from "../src/lib/people.js";
import { prisma } from "../src/lib/prisma.js";
import { fromMin, toMin } from "../src/lib/timing.js";
import { scan, type Caller } from "../src/modules/scans/service.js";
import { undo } from "../src/modules/scans/undo.js";

let failed = 0;
function check(name: string, ok: boolean, got?: unknown) {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : ` -> ${JSON.stringify(got)}`}`);
  if (!ok) failed++;
}
const rejects = async (work: Promise<unknown>, status: number) => work.then(() => false, (e) => e.status === status);

async function main() {
  // a time zone where it is about midday right now, so "one hour ago" is still today
  const offset = 12 - new Date().getUTCHours();
  const timezone = `Etc/GMT${offset <= 0 ? "+" : "-"}${Math.abs(offset)}`;
  const org = await prisma.organization.create({ data: { name: `scan-check ${randomUUID()}`, type: "OTHER", timezone } });
  const orgId = org.id;
  try {
    const user = (name: string, role: "ADMIN" | "MEMBER", active = true) =>
      prisma.user.create({ data: { orgId, name, role, active, code: name, passwordHash: "x" } });
    const admin = await user("admin", "ADMIN");
    const [ontime, late, outsider, inactive, replaced, kid] = [
      await user("ontime", "MEMBER"), await user("late", "MEMBER"), await user("outsider", "MEMBER"),
      await user("inactive", "MEMBER", false), await user("replaced", "MEMBER"), await user("kid", "MEMBER"),
    ];
    const group = await prisma.group.create({ data: { orgId, name: "Check class" } });
    for (const u of [ontime, late, inactive, replaced, kid]) await prisma.$transaction((tx) => addToClass(tx, u.id, group.id, "MEMBER"));
    await prisma.timingPolicy.create({ data: { orgId, scopeType: "ORG", scopeId: orgId, graceMin: 5, lateCutoffMin: 90, opensBeforeMin: 15, closesAfterEndMin: 0 } });
    // "late" has an own start time one hour ago, so a scan now is late
    const today = todayIn(timezone);
    const now = toMin(hhmmIn(new Date(), timezone));
    await prisma.timingPolicy.create({ data: { orgId, scopeType: "PERSON", scopeId: late.id, startTime: fromMin(now - 60) } });

    const session = (startOffset: number, endOffset: number, status: "SCHEDULED" | "LIVE" | "ENDED") =>
      prisma.session.create({
        data: { orgId, groupId: group.id, date: dbDate(today), status, startsAt: isoAt(today, fromMin(now + startOffset), timezone), endsAt: isoAt(today, fromMin(now + endOffset), timezone) },
      });
    const live = await session(-1, 60, "LIVE");
    const future = await session(120, 180, "SCHEDULED");
    const ended = await session(-200, -140, "ENDED");

    const token = async (u: { id: number }) => tokenFor(orgId, u.id, (await ensureCredential(prisma, orgId, u.id)).version);
    const staff: Caller = { orgId, user: { id: admin.id, orgId, name: "admin", role: "ADMIN" } };
    const send = (caller: Caller, t: string, sessionId?: number, extra: { byCode?: boolean; clientEventId?: string } = {}) =>
      scan(caller, { token: t, sessionId, clientEventId: extra.clientEventId ?? randomUUID(), byCode: extra.byCode });

    const eventId = randomUUID();
    const a = await send(staff, await token(ontime), live.id, { clientEventId: eventId });
    check("ACCEPTED present", a.result === "ACCEPTED" && a.status === "PRESENT" && !a.undoToken, a);
    const again = await send(staff, await token(ontime), live.id, { clientEventId: eventId });
    check("retry with the same id gives the same answer", again.result === "ACCEPTED" && again.scanEventId === a.scanEventId, again);
    check("retry made no second event", (await prisma.scanEvent.count({ where: { orgId, clientEventId: eventId } })) === 1);
    const d = await send(staff, await token(ontime), live.id);
    check("DUPLICATE", d.result === "DUPLICATE" && d.firstScanAt === a.checkInAt, d);
    const l = await send(staff, await token(late), live.id);
    check("ACCEPTED late (own timing)", l.result === "ACCEPTED" && l.status === "LATE" && (l.lateByMin ?? 0) >= 60, l);
    const w = await send(staff, await token(outsider), live.id);
    check("WRONG_CLASS", w.result === "WRONG_CLASS" && w.message === "Not in Check class.", w);
    check("NO_SESSION", (await send(staff, await token(kid), 999999999)).result === "NO_SESSION");
    check("TOO_EARLY", (await send(staff, await token(kid), future.id)).result === "TOO_EARLY");
    check("CLOSED", (await send(staff, await token(kid), ended.id)).result === "CLOSED");
    check("UNKNOWN", (await send(staff, "not-a-markit-card", live.id)).result === "UNKNOWN");
    const old = await token(replaced);
    await reissueCredential(prisma, orgId, replaced.id);
    check("REVOKED", (await send(staff, old, live.id)).result === "REVOKED");
    check("new card works", (await send(staff, await token(replaced), live.id)).result === "ACCEPTED");
    check("INACTIVE", (await send(staff, await token(inactive), live.id)).result === "INACTIVE");
    check("every scan was saved", (await prisma.scanEvent.count({ where: { orgId } })) === 11, await prisma.scanEvent.count({ where: { orgId } }));
    check("staff cannot check in by ID", await rejects(send(staff, "kid", live.id, { byCode: true }), 403));

    // kiosk
    const device = await prisma.device.create({ data: { orgId, name: "Check kiosk", kind: "KIOSK", keyHash: hashKey(newDeviceKey()) } });
    const kiosk: Caller = { orgId, device };
    check("kiosk: no class for an outsider", (await send(kiosk, await token(outsider))).result === "NO_SESSION");
    const k = await send(kiosk, "kid", undefined, { byCode: true });
    check("kiosk: picks the open session", k.result === "ACCEPTED" && k.session?.id === live.id && !!k.undoToken, k);
    check("undo: wrong token refused", await rejects(undo(device, k.scanEventId!, "wrong"), 404));
    check("undo: too late refused", await rejects(undo(device, k.scanEventId!, k.undoToken!, new Date(Date.now() + 12_000)), 409));
    await undo(device, k.scanEventId!, k.undoToken!);
    check("undo: the record is gone", (await prisma.attendance.count({ where: { sessionId: live.id, userId: kid.id } })) === 0);
    check("undo: only once", await rejects(undo(device, k.scanEventId!, k.undoToken!), 404));
    check("undo: in the audit log", (await prisma.auditLog.count({ where: { orgId, action: "KIOSK_UNDO", actorType: "DEVICE" } })) === 1);
  } finally {
    await prisma.auditLog.deleteMany({ where: { orgId } });
    await prisma.scanEvent.deleteMany({ where: { orgId } });
    await prisma.attendance.deleteMany({ where: { session: { orgId } } });
    await prisma.session.deleteMany({ where: { orgId } });
    await prisma.timingPolicy.deleteMany({ where: { orgId } });
    await prisma.device.deleteMany({ where: { orgId } });
    await prisma.enrollment.deleteMany({ where: { group: { orgId } } });
    await prisma.group.deleteMany({ where: { orgId } });
    await prisma.credential.deleteMany({ where: { orgId } });
    await prisma.user.deleteMany({ where: { orgId } });
    await prisma.organization.delete({ where: { id: orgId } });
    await prisma.$disconnect();
  }
  if (failed) throw new Error(`${failed} check(s) failed`);
  console.log("\nAll scan checks passed");
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
