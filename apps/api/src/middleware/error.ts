// Last middleware in the chain: catches any error and sends a clean JSON response.
import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../lib/errors.js";

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  // Zod found a bad request body -> 400 with a list of problems per field
  if (err instanceof ZodError) {
    const fields = err.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
    return res.status(400).json({ error: "Invalid input", fields });
  }
  // An error we threw on purpose (wrong password, email taken...)
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(err);
  res.status(500).json({ error: "Something went wrong" });
};
