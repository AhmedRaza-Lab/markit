# ADR-018: QR card tokens and device keys

**Date:** 2026-11-29 · **Status:** Accepted (built)

## Card tokens
- The token is **derived**, not random: `"mk1." + base32(HMAC_SHA256(QR_SECRET, "orgId.userId.version"))` (20 characters).
- The database keeps only `sha256(token)`. My QR and card printing compute the token again.
- **Reissue** revokes the row and adds version + 1. Old rows stay, so an old card answers "Card replaced" instead of "Unknown".
- Cards printed before this change stop working.

## Device keys
- Each kiosk / scanner gets a random key (`dk_` + 24 characters), shown **once**; only its hash is stored.
- Sent as `deviceKey` in the body or the `x-device-key` header. Revoking works at once. The shared `KIOSK_KEY` is gone.
- The seeds create devices with **fixed keys for local development only** (printed by the seed). Do not use them anywhere else.

## Other limits
- Login: 5 **wrong** passwords per minute per address (correct logins are not counted, so switching test accounts is not blocked).
- Scans: 10 per second per device or user. Both limits are in memory.
- Kiosk undo: same device, within 11 s (10 s on screen), needs the one-time undo token.

## Consequences
- `QR_SECRET` must stay the same: changing it makes every card stop working, and anyone who has it can make cards.
- A printed card is static, so a photo of it works for a friend (accepted for V1, B3). Reissue is the remedy.
