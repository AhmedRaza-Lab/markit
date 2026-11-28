// Zod checks for the check-in endpoints.
import { z } from "zod";

export const scanSchema = z.object({ token: z.string().min(1).max(200) });
export const codeSchema = z.object({ classCode: z.string().trim().min(1).max(20) });
// Kiosk: the person's ID (roll no. / employee ID) or the secret from their QR card
export const kioskSchema = z.object({ code: z.string().trim().min(1).max(100) });
