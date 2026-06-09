# Project Overview

This is a full-stack mobile/web trading application built with TypeScript, React (Vite), Node.js, and Capacitor for native mobile (iOS/Android). The backend uses Drizzle ORM with a MySQL database for the core application schema. A Replit PostgreSQL database is also provisioned as a starter schema for users, sessions, and posts.

## Key directories

- `client/` — React frontend (Vite)
- `server/` — Node.js API server
- `drizzle/` — Drizzle ORM schema and migrations (MySQL dialect)
- `db/` — PostgreSQL starter schema (`schema.sql`) and documentation

## Database

Two databases are configured:

1. **MySQL (application)** — used by the app via `server/db.ts` and `drizzle/schema.ts`. Connection string stored in `DATABASE_URL` (MySQL format).
2. **PostgreSQL (starter schema)** — provisioned via Replit's built-in PostgreSQL. Tables: `users`, `sessions`, `posts`. See `db/README.md` for connection details.

## User preferences

_No preferences recorded yet._
