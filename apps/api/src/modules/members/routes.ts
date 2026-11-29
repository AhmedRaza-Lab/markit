// Actions on people that are not about one page: reset a password, Excel import, QR cards to print, new card.
import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { myGroupIds } from "../../lib/access.js";
import { audit, userActor } from "../../lib/audit.js";
import { ensureCredential, qrSvg, reissueCredential, tokenFor } from "../../lib/credential.js";
import { AppError } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { id, password } from "../../lib/validate.js";
import { importSchema } from "./schema.js";
import { importMembers } from "./service.js";

export const membersRouter = Router();
membersRouter.use(requireAuth);

async function findUser(orgId: number, userId: number) {
  const user = await prisma.user.findFirst({ where: { id: userId, orgId } });
  if (!user) throw new AppError(404, "Member not found");
  return user;
}

// Excel import: the browser sends the rows as JSON. { dryRun: true } = preview only.
membersRouter.post("/import", requireRole("ADMIN"), async (req, res) => {
  const { rows, dryRun } = importSchema.parse(req.body);
  res.json(await importMembers(req.user!.orgId, rows, dryRun));
});

// No OTP / email in V1: the admin types a new password for the person.
membersRouter.post("/:id/password", requireRole("ADMIN"), async (req, res) => {
  const input = z.object({ password }).parse(req.body);
  const user = await findUser(req.user!.orgId, id.parse(req.params.id));
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(input.password, 10) } });
  res.json({ ok: true });
});

// Printable cards: GET /members/qr?ids=1,2. A teacher may only print students of their classes.
membersRouter.get("/qr", requireRole("ADMIN", "MANAGER"), async (req, res) => {
  const caller = req.user!;
  const wanted = z
    .string()
    .regex(/^\d+(,\d+)*$/, "Pick at least one person")
    .parse(req.query.ids)
    .split(",")
    .map(Number)
    .slice(0, 500);
  const mine = caller.role === "ADMIN" ? undefined : await myGroupIds(caller);
  const users = await prisma.user.findMany({
    where: {
      orgId: caller.orgId,
      id: { in: wanted },
      ...(mine ? { enrollments: { some: { role: "MEMBER" as const, active: true, groupId: { in: mine } } } } : {}),
    },
    include: { org: true, enrollments: { where: { active: true, group: { archivedAt: null } }, include: { group: true } } },
  });
  if (users.length !== new Set(wanted).size) throw new AppError(403, "You can only print cards of your own students.");
  const cards = [];
  for (const userId of wanted) {
    const u = users.find((x) => x.id === userId)!;
    const card = await ensureCredential(prisma, caller.orgId, u.id);
    cards.push({
      id: u.id,
      name: u.name,
      code: u.code ?? "",
      orgName: u.org.name,
      svg: await qrSvg(tokenFor(caller.orgId, u.id, card.version)),
      classes: u.enrollments.map((e) => e.group.name).slice(0, 2).join(", "),
    });
  }
  res.json(cards);
});

// Lost or shared card: the old one stops working at once.
membersRouter.post("/:id/credential/reissue", requireRole("ADMIN"), async (req, res) => {
  const caller = req.user!;
  const user = await findUser(caller.orgId, id.parse(req.params.id));
  const card = await prisma.$transaction(async (tx) => {
    const next = await reissueCredential(tx, caller.orgId, user.id);
    await audit(tx, userActor(caller), { action: "CARD_REISSUE", target: user.name, before: `Card v${next.version - 1}`, after: `Card v${next.version}`, reason: "Reissued by admin" });
    return next;
  });
  res.json({ version: card.version });
});
