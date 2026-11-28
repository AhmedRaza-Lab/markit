# ADR-004: Run locally only (no Hostinger / no deploy for now)

**Date:** 2026-11-25 · **Status:** Accepted · Supersedes the Hostinger part of [[ADR-003 MySQL and Hostinger]]

## Decision
- MarkIt runs on the owner's PC only. No hosting provider is chosen.
- MySQL and "no Docker" from ADR-003 stay.
- Decide on hosting later, only when it is needed.

## Why
- Deploying early added constraints (Node-capable plan, long-running processes) with no benefit while the app is still being built
- Demos (Upwork video, first school) can be shown from localhost

## Consequence
- Roadmap: no "Deploy" item; the demo video is recorded from localhost. Deploy is parked.
- Live updates can use SSE freely (no shared-hosting limits)
- `secure` cookie flag stays tied to `NODE_ENV=production`, so it works over plain http locally
- **Watch out (Week 3 scan page):** a phone browser only allows camera access on HTTPS or localhost. To scan from a phone on the same Wi-Fi, serve the web app over HTTPS on the LAN (e.g. `@vitejs/plugin-basic-ssl`), or test scanning with a desktop webcam first.
- Run steps live in the repo `README.md`.
