// Rotating QR token. The QR on the teacher's screen changes every 30 seconds, so a photo of it
// sent to a friend at home stops working almost at once.
// token = "<sessionId>.<window>.<signature>", where window = which 30-second slot we are in
// and signature = HMAC(sessionId + window, QR_SECRET). Only our server knows the secret, so nobody can forge a token.
import { createHmac, timingSafeEqual } from "node:crypto";

export const WINDOW_SECONDS = 30;

function sign(sessionId: number, window: number): string {
  return createHmac("sha256", process.env.QR_SECRET!).update(`${sessionId}.${window}`).digest("hex").slice(0, 20);
}

const currentWindow = () => Math.floor(Date.now() / 1000 / WINDOW_SECONDS);

export function makeQrToken(sessionId: number) {
  const window = currentWindow();
  const secondsLeft = WINDOW_SECONDS - (Math.floor(Date.now() / 1000) % WINDOW_SECONDS);
  return { token: `${sessionId}.${window}.${sign(sessionId, window)}`, secondsLeft };
}

// Returns the sessionId if the token is genuine and fresh, else null.
// The previous window is accepted too, so a student who scans just as the QR changes is not rejected.
export function readQrToken(token: string): { sessionId: number; fresh: boolean } | null {
  const [id, win, sig] = token.split(".");
  const sessionId = Number(id);
  const window = Number(win);
  if (!Number.isInteger(sessionId) || !Number.isInteger(window) || !sig) return null;

  const expected = Buffer.from(sign(sessionId, window));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null; // forged

  return { sessionId, fresh: currentWindow() - window <= 1 };
}
