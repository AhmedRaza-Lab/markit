// Settings → Devices (register, revoke) and Settings → Audit log. Also GET /devices/lookup, which the kiosk
// calls with its key to show its own name.
import type { Device } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { audit, userActor } from "../../lib/audit.js";
import { deviceFromKey, hashKey, newDeviceKey, ONLINE_MS } from "../../lib/deviceKey.js";
import { AppError } from "../../lib/errors.js";
import { addDays, isoAt } from "../../lib/localTime.js";
import { prisma } from "../../lib/prisma.js";
import { id, optDate, pageFields } from "../../lib/validate.js";

export const deviceView = (d: Device) => ({
  id: d.id,
  name: d.name,
  kind: d.kind,
  place: d.place ?? undefined,
  boundGroupId: d.boundGroupId ?? undefined,
  lastSeenAt: d.lastSeenAt?.toISOString(),
  online: !d.revokedAt && !!d.lastSeenAt && Date.now() - d.lastSeenAt.getTime() < ONLINE_MS,
  revoked: d.revokedAt !== null,
});

export const devicesRouter = Router();

// No login: the key itself is the proof. 404 (not 401) so a wrong key never logs a browser user out.
devicesRouter.get("/lookup", async (req, res) => {
  const { key } = z.object({ key: z.string().min(1).max(100) }).parse(req.query);
  const device = await deviceFromKey(key);
  if (!device) throw new AppError(404, "Device key not accepted.");
  res.json(deviceView(device));
});

const admin = [requireAuth, requireRole("ADMIN")];

devicesRouter.get("/", ...admin, async (req, res) => {
  const rows = await prisma.device.findMany({ where: { orgId: req.user!.orgId }, orderBy: [{ revokedAt: "asc" }, { id: "asc" }] });
  res.json(rows.map(deviceView));
});

// The key is in this answer only; afterwards nobody can read it again.
devicesRouter.post("/", ...admin, async (req, res) => {
  const user = req.user!;
  const input = z
    .object({
      name: z.string().trim().min(2, "Enter a device name.").max(80),
      kind: z.enum(["KIOSK", "FIXED_SCANNER", "STAFF_PHONE"]).default("KIOSK"),
      place: z.string().trim().max(80).optional(),
      boundGroupId: z.number().int().positive().optional(),
    })
    .parse(req.body);
  if (input.boundGroupId && !(await prisma.group.findFirst({ where: { id: input.boundGroupId, orgId: user.orgId } }))) {
    throw new AppError(404, "Class not found");
  }
  const key = newDeviceKey();
  const device = await prisma.$transaction(async (tx) => {
    const created = await tx.device.create({ data: { orgId: user.orgId, ...input, place: input.place || null, keyHash: hashKey(key) } });
    await audit(tx, userActor(user), { action: "DEVICE_CHANGE", target: created.name, after: "Registered" });
    return created;
  });
  res.status(201).json({ device: deviceView(device), key });
});

devicesRouter.post("/:id/revoke", ...admin, async (req, res) => {
  const user = req.user!;
  const device = await prisma.device.findFirst({ where: { id: id.parse(req.params.id), orgId: user.orgId } });
  if (!device) throw new AppError(404, "Device not found");
  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.device.update({ where: { id: device.id }, data: { revokedAt: device.revokedAt ?? new Date() } });
    await audit(tx, userActor(user), { action: "DEVICE_CHANGE", target: device.name, before: "Active", after: "Revoked" });
    return saved;
  });
  res.json(deviceView(updated));
});

export const auditRouter = Router();
auditRouter.get("/", ...admin, async (req, res) => {
  const q = z
    .object({
      from: optDate,
      to: optDate,
      actor: z.string().trim().max(60).optional(),
      action: z.preprocess((v) => v || undefined, z.enum(["CORRECTION", "KIOSK_UNDO", "CARD_REISSUE", "TIMING_CHANGE", "DEVICE_CHANGE", "ENROLLMENT_CHANGE", "SESSION_CANCEL"]).optional()),
      ...pageFields,
    })
    .parse(req.query);
  const orgId = req.user!.orgId;
  const { timezone } = await prisma.organization.findUniqueOrThrow({ where: { id: orgId } });
  const where = {
    orgId,
    action: q.action,
    actorName: q.actor ? { contains: q.actor } : undefined,
    createdAt: {
      gte: q.from ? isoAt(q.from, "00:00", timezone) : undefined,
      lt: q.to ? isoAt(addDays(q.to, 1), "00:00", timezone) : undefined,
    },
  };
  const [total, rows] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({ where, orderBy: { id: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
  ]);
  res.json({
    total,
    page: q.page,
    pageSize: q.pageSize,
    items: rows.map((a) => ({
      id: a.id,
      at: a.createdAt.toISOString(),
      actor: { type: a.actorType, name: a.actorName },
      action: a.action,
      target: a.target,
      before: a.before ?? undefined,
      after: a.after ?? undefined,
      reason: a.reason ?? undefined,
    })),
  });
});
