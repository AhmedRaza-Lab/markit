// Entry point: creates the Express app and starts listening.
import "dotenv/config"; // loads .env into process.env
import express from "express";
import cookieParser from "cookie-parser";
import { prisma } from "./lib/prisma.js";
import { authRouter } from "./modules/auth/routes.js";
import { groupsRouter } from "./modules/groups/routes.js";
import { membersRouter } from "./modules/members/routes.js";
import { orgsRouter } from "./modules/orgs/routes.js";
import { sessionsRouter } from "./modules/sessions/routes.js";
import { checkinsRouter } from "./modules/checkins/routes.js";
import { dashboardRouter } from "./modules/dashboard/routes.js";
import { meRouter } from "./modules/me/routes.js";
import { reportsRouter } from "./modules/reports/routes.js";
import { leavesRouter } from "./modules/leaves/routes.js";
import { errorHandler } from "./middleware/error.js";

if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is missing in .env");
if (!process.env.QR_SECRET) throw new Error("QR_SECRET is missing in .env");

const app = express();

app.use(express.json()); // lets us read JSON request bodies
app.use(cookieParser()); // lets us read cookies (the login token)

// Health check: asks MySQL "SELECT 1" to prove the DB connection works.
app.get("/api/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", db: "ok" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "error", db: "down" });
  }
});

app.use("/api/auth", authRouter);
app.use("/api/orgs", orgsRouter);
app.use("/api/members", membersRouter);
app.use("/api/groups", groupsRouter);
app.use("/api/sessions", sessionsRouter);
app.use("/api/checkins", checkinsRouter);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/me", meRouter);
app.use("/api/reports", reportsRouter);
app.use("/api/leaves", leavesRouter);

app.use(errorHandler); // must be last

const port = Number(process.env.PORT) || 4000;
app.listen(port, () => console.log(`API running on http://localhost:${port}`));
