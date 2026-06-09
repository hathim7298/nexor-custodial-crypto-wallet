# Project Overview

This is a full-stack mobile/web trading application built with TypeScript, React (Vite), Node.js, and Capacitor for native mobile (iOS/Android). The backend uses Drizzle ORM with a MySQL database for the core application schema. A Replit PostgreSQL database is also provisioned and holds a starter schema (users, sessions, posts).

## Key directories

- `client/` — React frontend (Vite)
- `server/` — Node.js API server
- `drizzle/` — Drizzle ORM schema and migrations (MySQL dialect)
- `db/` — PostgreSQL starter schema (`schema.sql`) and documentation (`README.md`)

## Databases

Two separate databases are configured:

| Database   | Connection | Used by |
|------------|------------|---------|
| MySQL (app schema) | `DATABASE_URL` secret — MySQL connection string | `server/db.ts`, `drizzle/schema.ts`, `drizzle.config.ts` |
| PostgreSQL (starter schema) | Individual `PG*` env vars (`PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE`) | `db/schema.sql` — tables: `users`, `sessions`, `posts` |

> **Do not** use `DATABASE_URL` for the PostgreSQL connection — it is reserved for the MySQL app database. Construct the PostgreSQL URL from `PG*` variables or let `pg` pick them up automatically. See `db/README.md` for details.

## User preferences

_No preferences recorded yet._
