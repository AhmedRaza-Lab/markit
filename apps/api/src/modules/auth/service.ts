// Business logic for auth: talks to the database, no Express stuff in here.
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../lib/errors.js";
import type { LoginInput } from "./schema.js";

// What we send back about a user. Never includes passwordHash.
const userSelect = {
  id: true,
  name: true,
  email: true,
  code: true,
  role: true,
  orgId: true,
  org: { select: { name: true, type: true, onboardedAt: true } },
} as const;

// Turn the DB row into what the browser gets: org.onboardedAt becomes a simple true/false `org.onboarded`.
function toPublicUser<U extends { org: { onboardedAt: Date | null } }>(user: U) {
  const { onboardedAt, ...org } = user.org;
  return { ...user, org: { ...org, onboarded: onboardedAt !== null } };
}

const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

export function createToken(userId: number) {
  return jwt.sign({ userId }, process.env.JWT_SECRET!, { expiresIn: "7d" });
}

// There is no public signup. The first ADMIN comes from `npm run seed`; admins add other users later.

// Login by email OR ID code. Codes are only unique inside one organization,
// so for a code we check every user with that code and return the one whose password matches.
export async function login(input: LoginInput) {
  const candidates = await prisma.user.findMany({
    where: input.identifier.includes("@")
      ? { email: input.identifier.toLowerCase() }
      : { code: input.identifier },
    take: 20,
  });

  for (const u of candidates) {
    if (u.active && (await bcrypt.compare(input.password, u.passwordHash))) {
      return getUser(u.id);
    }
  }
  // Check a password even when nobody matched, so the answer takes as long either way (no hint which emails exist).
  if (candidates.length === 0) await bcrypt.compare(input.password, DUMMY_HASH);
  // Same message for "no such user" and "wrong password" so we don't leak which emails exist.
  throw new AppError(401, "Incorrect email / ID code or password");
}

export async function getUser(id: number) {
  return toPublicUser(await prisma.user.findUniqueOrThrow({ where: { id }, select: userSelect }));
}
