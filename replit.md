# Project Overview

This is a full-stack mobile/web trading application built with TypeScript, React (Vite), Node.js, and Capacitor for native mobile (iOS/Android).

## Key directories

- `client/` — React frontend (Vite)
- `server/` — Node.js API server
- `drizzle/` — Drizzle ORM schema and migrations (MySQL dialect, for future MySQL connection)
- `db/` — PostgreSQL starter schema (`schema.sql`) and documentation (`README.md`)

## Database

Replit's built-in **PostgreSQL** database is provisioned and connected via `DATABASE_URL`. The starter schema (tables: `users`, `sessions`, `posts`) is defined in `db/schema.sql`.

Apply or re-apply the schema with:

```bash
npm run db:migrate
```

The existing `server/db.ts` and `drizzle/schema.ts` files use a MySQL dialect and are written for an external MySQL service. If a MySQL database is added, rename its connection string to `MYSQL_DATABASE_URL` and update `server/_core/env.ts` and `drizzle.config.ts` accordingly to keep the two databases separate.

## User preferences

_No preferences recorded yet._
