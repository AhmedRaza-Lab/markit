// Writes one line to the audit log ("who changed what, when, why"). Call it inside the same transaction
// as the change, so a change is never saved without its log line.
import type { AuditAction, Prisma } from "@prisma/client";
import type { AuthUser } from "../middleware/auth.js";
import { prisma } from "./prisma.js";

type Entry = { action: AuditAction; target: string; before?: string; after?: string; reason?: string };
export type Actor = { orgId: number; actorType: "USER" | "DEVICE" | "SYSTEM"; actorId?: number; actorName: string };

export const userActor = (u: AuthUser): Actor => ({ orgId: u.orgId, actorType: "USER", actorId: u.id, actorName: u.name });

export function audit(db: Prisma.TransactionClient | typeof prisma, actor: Actor, entry: Entry) {
  return db.auditLog.create({ data: { ...actor, ...entry, target: entry.target.slice(0, 190) } });
}
