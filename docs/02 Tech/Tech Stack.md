# Tech Stack

Chosen to match what I already know (Node.js / Express) and to stay simple.

| Part | Choice | Why |
|------|--------|-----|
| Backend | Node.js + Express + TypeScript | Already known |
| Database | MySQL | Installed locally; reports need relations and date queries |
| ORM | Prisma | Easy schema + migrations |
| Auth | JWT in httpOnly cookie, bcrypt passwords | Simple, no third-party service |
| Validation | Zod | Same schemas for API input |
| Frontend | React + Vite + TypeScript + Tailwind CSS | Fast to build, matches the Figma design |
| QR generate | `qrcode` (server) | Rotating session token → QR image / data URL |
| QR scan | `html5-qrcode` (browser) | Works in phone browser, no native app needed |
| Live updates | Server-Sent Events (or polling every 3 sec in V1) | Teacher list updates as students check in |
| Excel | `exceljs` | Import members, export reports |
| Run | Local PC only (no deploy for now) | Hosting is decided later, see [[ADR-004 Local only for now]]. No Docker |

See [[ADR-002 Web app first]], [[ADR-003 MySQL and Hostinger]] and [[ADR-004 Local only for now]].
