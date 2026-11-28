# ADR-003: MySQL database, Hostinger deploy, no Docker (for now)

**Date:** 2026-11-22 · **Status:** Partly superseded — the Hostinger deploy is on hold, see [[ADR-004 Local only for now]]. MySQL and no-Docker still apply.

## Decision
- Use **MySQL** (not PostgreSQL) with Prisma.
- Deploy to **Hostinger**.
- Do **not** use Docker in V1.

## Why
- Hostinger provides MySQL by default; Postgres would need a VPS we manage ourselves
- Docker added setup work with no benefit while we develop locally and deploy to Hostinger
- The Data Model works unchanged in MySQL (Prisma supports enums, unique constraints and date queries)

## Consequence
- `schema.prisma` uses `provider = "mysql"`
- Local dev: MySQL installed on the PC (or XAMPP/Laragon)
- Check the Hostinger plan: Node.js apps need a plan with Node support (Business/Cloud) or a VPS; basic shared hosting is PHP only
- Rotating-QR and SSE live updates need a long-running Node process, so polling every 3 sec is the safe fallback on Hostinger
