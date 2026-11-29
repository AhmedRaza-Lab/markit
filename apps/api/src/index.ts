// Entry point: creates the Express app and starts listening.
import "dotenv/config"; // loads .env into process.env
import express from "express";
import cookieParser from "cookie-parser";
import { prisma } from "./lib/prisma.js";
import { attendanceRouter } from "./modules/attendance/routes.js";
import { authRouter } from "./modules/auth/routes.js";
import { classesRouter } from "./modules/classes/routes.js";
import { dashboardRouter } from "./modules/dashboard/routes.js";
import { auditRouter, devicesRouter } from "./modules/devices/routes.js";
import { leavesRouter } from "./modules/leaves/routes.js";
import { meRouter } from "./modules/me/routes.js";
import { membersRouter } from "./modules/members/routes.js";
import { departmentsRouter, orgRouter } from "./modules/org/routes.js";
import { orgsRouter } from "./modules/orgs/routes.js";
import { reportsRouter } from "./modules/reports/routes.js";
import { kioskRouter, scansRouter } from "./modules/scans/routes.js";
import { sessionsRouter } from "./modules/sessions/routes.js";
import { studentsRouter } from "./modules/students/routes.js";
import { teachersRouter } from "./modules/teachers/routes.js";
import { timingRouter } from "./modules/timing/routes.js";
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
app.use("/api/org", orgRouter);
app.use("/api/departments", departmentsRouter);
app.use("/api/teachers", teachersRouter);
app.use("/api/classes", classesRouter);
app.use("/api/timing", timingRouter);
app.use("/api/sessions", sessionsRouter);
app.use("/api/attendance", attendanceRouter);
app.use("/api/scans", scansRouter);
app.use("/api/kiosk", kioskRouter);
app.use("/api/devices", devicesRouter);
app.use("/api/audit-log", auditRouter);
app.use("/api/students", studentsRouter);
app.use("/api/members", membersRouter);
app.use("/api/me", meRouter);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/reports", reportsRouter);
app.use("/api/leaves", leavesRouter);

app.use(errorHandler); // must be last

const port = Number(process.env.PORT) || 4000;
app.listen(port, () => console.log(`API running on http://localhost:${port}`));
