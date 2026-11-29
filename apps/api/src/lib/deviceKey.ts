// Device keys (ADR-018): each kiosk / scanner has its own random key. It is shown once; only its hash is stored.
import { randomBytes, timingSafeEqual } from "node:crypto";
import { base32, hashToken } from "./credential.js";
import { prisma } from "./prisma.js";

export const newDeviceKey = () => `dk_${base32(randomBytes(20), 24)}`;
export const hashKey = hashToken;
export const ONLINE_MS = 10 * 60_000;

export const sameText = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

// The device behind a key (null if unknown or revoked). Also records "last seen".
export async function deviceFromKey(key: string) {
  const device = await prisma.device.findUnique({ where: { keyHash: hashKey(key) } });
  if (!device || device.revokedAt) return null;
  return prisma.device.update({ where: { id: device.id }, data: { lastSeenAt: new Date() } });
}
