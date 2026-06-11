# Project Overview

This is a full-stack mobile/web trading application built with TypeScript, React (Vite), Node.js, and Capacitor for native mobile (iOS/Android).

## Key directories

- `client/` — React frontend (Vite)
- `server/` — Node.js API server
- `drizzle/` — Drizzle ORM schema and migrations (MySQL dialect, for future MySQL connection)
- `drizzle/pg/` — Drizzle ORM PostgreSQL migrations (generated from `server/pgDb.ts`)
- `db/` — PostgreSQL documentation and legacy `schema.sql` (historical reference only)

## Database

Replit's built-in **PostgreSQL** database is provisioned and connected via `DATABASE_URL`.

**`server/pgDb.ts` is the source of truth** for the PostgreSQL schema (tables: `users`, `sessions`, `posts`). Schema changes are managed with Drizzle ORM migrations stored in `drizzle/pg/`.

Apply pending schema changes with:

```bash
npm run db:push
```

This generates a new migration file from `server/pgDb.ts` and applies all unapplied migrations in order. See `db/README.md` for the full workflow.

The existing `server/db.ts` and `drizzle/schema.ts` files use a MySQL dialect and are written for an external MySQL service. If a MySQL database is added, rename its connection string to `MYSQL_DATABASE_URL` and update `server/_core/env.ts` and `drizzle.config.ts` accordingly to keep the two databases separate.

## User preferences

_No preferences recorded yet._
