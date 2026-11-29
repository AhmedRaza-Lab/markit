// A tiny in-memory rate limit (no extra package): at most `max` hits per key inside `windowMs`.
// Enough for one local server; it resets when the server restarts.
import { AppError } from "../lib/errors.js";

export function limiter(max: number, windowMs: number, message: string) {
  const hits = new Map<string, number[]>();
  const recent = (key: string) => (hits.get(key) ?? []).filter((t) => t > Date.now() - windowMs);
  return {
    // throws 429 when the key already used up its tries
    check(key: string) {
      if (recent(key).length >= max) throw new AppError(429, message);
    },
    hit(key: string) {
      if (hits.size > 5000) hits.clear();
      hits.set(key, [...recent(key), Date.now()]);
    },
  };
}
