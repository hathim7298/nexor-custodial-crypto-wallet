---
name: PostgreSQL is the only database (MySQL fully removed)
description: All MySQL scaffolding is gone; server/pgDb.ts + drizzle/pg is the only data layer.
---

This project has ONE database: Replit's built-in **PostgreSQL** on `DATABASE_URL`.
All MySQL scaffolding has been removed — `server/db.ts`, `drizzle/schema.ts`,
`drizzle.config.ts` (MySQL dialect), the root `drizzle/*.sql` MySQL migrations +
`drizzle/meta`, the `mysql2` dependency, and the `MYSQL_DATABASE_URL` env var are
all gone.

**The only data layer is `server/pgDb.ts`** (drizzle-orm/node-postgres). Schema
changes are made in `server/pgDb.ts` and migrated with `npm run db:push`
(drizzle-kit generate + migrate via `drizzle-pg.config.ts`, output in
`drizzle/pg/`). `db/schema.sql` is historical reference only.

**Why:** the original template shipped a MySQL/TiDB Drizzle layer that was never
connected here (no MySQL provisioned). It was dead weight that kept inviting
"which database?" confusion, so it was deleted once auth identity moved to PG.

**How to apply:** when adding/fixing any data feature, define the table in
`server/pgDb.ts` and wire routers to its helpers. There is no MySQL layer to
port from. Ignore lingering MySQL mentions in `template.json` (an inert
scaffolding snapshot, not active code).
