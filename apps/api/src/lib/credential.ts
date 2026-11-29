// QR cards (ADR-018). A token is DERIVED from (org, user, version) with a server secret, so My QR can always
// show it again, while the database keeps only its hash. Reissue = revoke the row and add the next version.
import { createHash, createHmac } from "node:crypto";
import type { Prisma } from "@prisma/client";
import QRCode from "qrcode";
import { prisma } from "./prisma.js";

type Db = Prisma.TransactionClient | typeof prisma;
const BASE32 = "abcdefghijklmnopqrstuvwxyz234567";

export function base32(bytes: Buffer, length: number) {
  let bits = 0, value = 0, out = "";
  for (const b of bytes) {
    value = ((value << 8) | b) & 0xffff;
    bits += 8;
    while (bits >= 5 && out.length < length) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  return out;
}

export function tokenFor(orgId: number, userId: number, version: number) {
  const mac = createHmac("sha256", process.env.QR_SECRET!).update(`${orgId}.${userId}.${version}`).digest();
  return `mk1.${base32(mac, 20)}`;
}
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

function create(db: Db, orgId: number, userId: number, version: number) {
  const token = tokenFor(orgId, userId, version);
  return db.credential.create({ data: { orgId, userId, version, tokenHash: hashToken(token), tokenHint: token.slice(-4) } });
}

// The person's current card; the first one is made when it is first needed.
export async function ensureCredential(db: Db, orgId: number, userId: number) {
  const latest = await db.credential.findFirst({ where: { userId }, orderBy: { version: "desc" } });
  if (latest && !latest.revokedAt) return latest;
  return create(db, orgId, userId, (latest?.version ?? 0) + 1);
}

export async function reissueCredential(db: Db, orgId: number, userId: number) {
  const current = await ensureCredential(db, orgId, userId);
  await db.credential.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  return create(db, orgId, userId, current.version + 1);
}

// Who owns this scanned text? Only inside the caller's organization.
export function findByToken(orgId: number, token: string) {
  return prisma.credential.findFirst({ where: { orgId, tokenHash: hashToken(token) }, include: { user: true } });
}

export const qrSvg = (text: string) => QRCode.toString(text, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
