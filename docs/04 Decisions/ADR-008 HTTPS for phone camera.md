# ADR-008: HTTPS for the phone camera

**Date:** 2026-11-25 · **Status:** Accepted

## Decision
- `npm run dev` (in `apps/web`) stays plain http for the laptop (camera works on `localhost`).
- `npm run dev:phone` = `vite --mode phone`: adds `@vitejs/plugin-basic-ssl` (self-signed certificate) and opens the server to the network. Open `https://<laptop-ip>:5173` on the phone, accept the warning once.

## Why
- Phone browsers only allow the camera on https pages (or localhost). A self-signed cert is free and needs no domain. Still local-only → [[ADR-004 Local only for now]]
- Kept as a separate script so normal development has no certificate warnings.

## Consequence
- Phone and laptop must be on the same Wi-Fi; the Windows firewall may ask to allow Node.
- If the camera is blocked, the class-code fallback always works.
