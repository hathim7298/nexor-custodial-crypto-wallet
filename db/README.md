# Database

Replit's built-in PostgreSQL database is provisioned for this project. The connection string is available as `DATABASE_URL` (set automatically by Replit), along with individual `PG*` variables.

## Environment variables

| Variable       | Description                             |
|----------------|-----------------------------------------|
| `DATABASE_URL` | Full PostgreSQL connection string       |
| `PGHOST`       | Database host                           |
| `PGPORT`       | Port (default 5432)                     |
| `PGUSER`       | Username                                |
| `PGPASSWORD`   | Password                                |
| `PGDATABASE`   | Database name                           |

> **MySQL note:** `drizzle/schema.ts` and `drizzle.config.ts` are written for an external MySQL/TiDB service. If a MySQL database is ever added, rename its secret to `MYSQL_DATABASE_URL` and update `server/_core/env.ts` and `drizzle.config.ts` accordingly so the two databases stay separate.

## Schema

The schema is defined in **`server/pgDb.ts`** using Drizzle ORM (`pgTable`). That file is the single source of truth — `db/schema.sql` is kept as a historical reference only.

| Table      | Columns                                                                |
|------------|------------------------------------------------------------------------|
| `users`    | id, name, email (unique), password_hash, created_at                    |
| `sessions` | id, user_id, token (unique), created_at, expires_at                    |
| `posts`    | id, user_id, title, body, created_at, updated_at                       |

## Applying migrations

### Push all pending migrations (recommended)

```bash
npm run db:push
```

This runs `drizzle-kit generate --config=drizzle-pg.config.ts && drizzle-kit migrate --config=drizzle-pg.config.ts`.  
It generates a new SQL migration file under `drizzle/pg/` for any schema changes and then applies all unapplied migrations in order.

### Generate a migration without applying it

```bash
npm run db:generate
```

### Apply already-generated migrations

```bash
npm run db:migrate
```

### Verify the schema was applied

```bash
psql "$DATABASE_URL" -c "\dt users sessions posts"
```

Expected output: three rows listing `users`, `sessions`, and `posts`.

## Workflow for schema changes

1. Edit `server/pgDb.ts` (add/modify a `pgTable` column or table).
2. Run `npm run db:push` — Drizzle diffs the schema and generates a numbered SQL file in `drizzle/pg/`, then applies it.
3. Commit both `server/pgDb.ts` and the new `drizzle/pg/*.sql` file so the migration history stays in version control.

## Connecting from application code

### Node.js — Drizzle ORM (recommended)

```ts
import { getPgDb } from "../server/pgDb";

const db = getPgDb();
const users = await db.select().from(pgUsers);
```

### Node.js — raw `pg`

```ts
import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const { rows } = await pool.query("SELECT * FROM users LIMIT 10");
```
