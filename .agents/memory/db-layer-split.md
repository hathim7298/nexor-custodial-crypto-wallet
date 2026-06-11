---
name: DB layer split (MySQL dead, Postgres live)
description: Why server/db.ts features silently fail and where data actually lives
---

`server/db.ts` uses the **mysql2** driver (`drizzle(process.env.DATABASE_URL)`),
but `DATABASE_URL` on Replit is **PostgreSQL**. mysql2 cannot speak the Postgres
wire protocol, so **every function in `server/db.ts` throws at query time**. Pool
creation is lazy and does NOT throw, so `getDb()` returns a truthy handle and the
failure only surfaces when a query actually runs (the `if (!db) return` guards
never trip).

**Live data lives in PostgreSQL via `server/pgDb.ts`** (drizzle/node-postgres on
`DATABASE_URL`). The tables that actually exist in PG come from `db/schema.sql`,
applied with `npm run db:migrate` (= `psql -f db/schema.sql`). `drizzle/schema.ts`
is the MySQL-dialect schema intended for a *future* `MYSQL_DATABASE_URL` and is
NOT connected in this environment.

**Why:** the README/threat-model describe the app as MySQL/TiDB, but no MySQL is
provisioned — only Replit's built-in Postgres. Do not trust those docs over the
live `DATABASE_URL` scheme.

**Consequence:** any tRPC procedure that calls `server/db.ts` (trades, balances,
KYC, notifications, `upsertUser`/`getUserByEmail`) is non-functional until ported
to `pgDb.ts` + `db/schema.sql`. The invite-code system HAS been ported
(`invite_codes` table + invite fns in `pgDb.ts`; routers import them from
`./pgDb`).

**Known still-broken (as of this port):** `setupAccount` validates the invite via
PG (works) but then calls `upsertUser` (MySQL) before `upsertPgUserPassword`, so
end-to-end registration throws. `loginWithPassword` also calls `getUserByEmail`
(MySQL) to resolve openId.

**How to apply:** when adding or fixing any data feature, define the table in
`db/schema.sql` AND `pgDb.ts`, and wire routers to the `pgDb` helpers — not
`server/db.ts`.
