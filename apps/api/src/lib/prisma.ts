// One shared Prisma connection to MySQL. Every file imports this instead of creating its own.
import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();
