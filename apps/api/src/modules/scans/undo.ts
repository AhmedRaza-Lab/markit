// Kiosk "Not you? Undo" (ADR-014): the same device may take back its own scan for 10 seconds.
import type { Device } from "@prisma/client";
import { audit } from "../../lib/audit.js";
import { sameText } from "../../lib/deviceKey.js";
import { AppError } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { statusLabel } from "../../lib/rate.js";

export const UNDO_LIMIT_MS = 11_000; // 10 s on screen, plus a second for the network

export async function undo(device: Device, scanEventId: number, undoToken: string, now = new Date()) {
  const event = await prisma.scanEvent.findFirst({ where: { id: scanEventId, orgId: device.orgId, deviceId: device.id, result: "ACCEPTED" } });
  if (!event || !event.undoToken || event.undoneAt || !sameText(event.undoToken, undoToken)) throw new AppError(404, "Nothing to undo.");
  if (now.getTime() - event.scannedAt.getTime() > UNDO_LIMIT_MS) throw new AppError(409, "Too late to undo. Ask your teacher.");

  await prisma.$transaction(async (tx) => {
    // only the record this scan wrote (a later manual correction clears scanEventId)
    const record = await tx.attendance.findFirst({ where: { scanEventId: event.id }, include: { session: { include: { group: true } }, user: true } });
    if (!record) throw new AppError(404, "Nothing to undo.");
    await tx.attendance.delete({ where: { id: record.id } });
    await tx.scanEvent.update({ where: { id: event.id }, data: { undoneAt: now } });
    await audit(
      tx,
      { orgId: device.orgId, actorType: "DEVICE", actorId: device.id, actorName: device.name },
      { action: "KIOSK_UNDO", target: `${record.user.name} · ${record.session.group.name}`, before: statusLabel(record.status), after: "Not marked" },
    );
  });
  return { ok: true };
}
