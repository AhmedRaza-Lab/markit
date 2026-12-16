// Ends forgotten sessions by themselves (the owner asked for it on 2026-12-13, see ADR-020).
// A LIVE session ends AUTO_END_AFTER_MIN minutes after its scan window closed (end time + "closes after end").
// It runs lazily (before a session starts and when today's lists load) and once a minute in the background.
import { audit } from "./audit.js";
import { dateStr, isoAt } from "./localTime.js";
import { prisma } from "./prisma.js";
import { loadTiming } from "./timingLayers.js";
import { closeSession } from "./closeSession.js";

export const AUTO_END_AFTER_MIN = 15;

// The moment a LIVE session ends by itself
export function autoEndAt(date: string, endTime: string, closesAfterEndMin: number, tz: string) {
  return new Date(isoAt(date, endTime, tz).getTime() + (closesAfterEndMin + AUTO_END_AFTER_MIN) * 60_000);
}

// Ends every forgotten session of one organization (or of all, without orgId). Returns how many were ended.
export async function endForgotten(orgId?: number, now = new Date()) {
  // cheap first look: only sessions whose planned end has passed (uses the orgId+status+startsAt index)
  const live = await prisma.session.findMany({
    where: { status: "LIVE", endsAt: { lt: now }, ...(orgId ? { orgId } : {}) },
    include: { group: { select: { name: true } } },
  });
  if (live.length === 0) return 0;
  let ended = 0;
  for (const org of [...new Set(live.map((s) => s.orgId))]) {
    const t = await loadTiming(org);
    for (const s of live.filter((x) => x.orgId === org)) {
      const timing = t.effective(s.groupId, s);
      if (autoEndAt(dateStr(s.date), timing.endTime.value, timing.closesAfterEndMin.value, t.tz) > now) continue;
      const done = await prisma.$transaction(async (tx) => {
        if (!(await closeSession(tx, s))) return false;
        await audit(tx, { orgId: org, actorType: "SYSTEM", actorName: "MarkIt" }, {
          action: "SESSION_AUTO_END",
          target: `${s.group.name} · ${dateStr(s.date)}`,
          before: "Live",
          after: "Ended",
          reason: "Nobody ended it, so it ended by itself after its scan window closed.",
        });
        return true;
      });
      if (done) ended++;
    }
  }
  return ended;
}

// Background check once a minute, so a forgotten session ends even when nobody opens MarkIt.
export function startAutoEnd(everyMs = 60_000) {
  const timer = setInterval(() => {
    endForgotten().catch((e) => console.error("Auto-end failed:", e));
  }, everyMs);
  timer.unref(); // never keeps the process alive on its own
  return timer;
}
