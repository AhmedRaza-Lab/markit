// One-time data step of the schema v2 upgrade: gives every existing person a QR card credential.
// (SQL cannot compute the token, so it is done here.) Safe to run again: it only creates what is missing.
// Run with:  npx tsx prisma/migrate-data.ts
import "dotenv/config";
import { ensureCredential } from "../src/lib/credential.js";
import { prisma } from "../src/lib/prisma.js";

async function main() {
  const users = await prisma.user.findMany({ where: { credentials: { none: {} } }, select: { id: true, orgId: true } });
  for (const u of users) await ensureCredential(prisma, u.orgId, u.id);
  console.log(`Cards created: ${users.length}. People: ${await prisma.user.count()}, active cards: ${await prisma.credential.count({ where: { revokedAt: null } })}.`);
}

main().finally(() => prisma.$disconnect());
