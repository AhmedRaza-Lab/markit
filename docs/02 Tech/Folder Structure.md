# Folder Structure

One repo with the backend, the frontend and these docs together, so Claude Code can read the docs while coding.

```
markit/
├── CLAUDE.md            ← instructions Claude Code reads first
├── docs/                ← this Obsidian vault (open this folder in Obsidian)
├── apps/
│   ├── api/             ← Express + Prisma
│   │   ├── prisma/schema.prisma
│   │   └── src/
│   │       ├── modules/ (auth, orgs, members, sessions, checkins, reports, leaves)
│   │       ├── middleware/ (auth, roles, error)
│   │       └── index.ts
│   └── web/             ← React + Vite + Tailwind
│       └── src/
│           ├── pages/ (admin, teacher, member, kiosk)
│           ├── components/ (Button, Input, StatusBadge, StatCard, Sidebar…)
│           └── lib/api.ts
└── .env.example         ← DATABASE_URL (MySQL), JWT secret, etc.
```

Each backend module has: `routes.ts`, `service.ts`, `schema.ts` (Zod).
