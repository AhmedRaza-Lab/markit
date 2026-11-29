// Last middleware in the chain: catches any error and sends a clean JSON response.
// Shape the web expects: { error: string, fields?: [{ field, message }] }.
import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../lib/errors.js";

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  // Zod found a bad request body or query -> 400 with the first problem per field
  if (err instanceof ZodError) {
    const seen = new Map<string, string>();
    for (const i of err.issues) if (!seen.has(i.path.join("."))) seen.set(i.path.join("."), i.message);
    const fields = [...seen].map(([field, message]) => ({ field, message }));
    return res.status(400).json({ error: "Check the highlighted fields.", fields });
  }
  // An error we threw on purpose (wrong password, email taken...)
  if (err instanceof AppError) {
    const fields = Object.entries(err.fields).map(([field, message]) => ({ field, message }));
    return res.status(err.status).json({ error: err.message, fields, ...err.extra });
  }
  if (err?.type === "entity.parse.failed") return res.status(400).json({ error: "The request is not valid JSON." });
  console.error(err);
  res.status(500).json({ error: "Something went wrong" });
};
