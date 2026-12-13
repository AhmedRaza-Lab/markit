// Zod schemas: describe what a valid request body looks like.
// If the body doesn't match, .parse() throws and the client gets a 400.
import { z } from "zod";

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Enter your email or ID code").max(120), // email or ID code
  password: z.string().min(1, "Enter your password").max(100),
});

export type LoginInput = z.infer<typeof loginSchema>;
