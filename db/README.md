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

> **MySQL note:** The existing Drizzle ORM code in `server/db.ts` and `drizzle.config.ts` also reads `DATABASE_URL`, but was written for an external MySQL service. If a MySQL database is ever added alongside PostgreSQL, rename the MySQL secret to `MYSQL_DATABASE_URL` and update `server/_core/env.ts` and `drizzle.config.ts` to read from that variable instead.

## Schema

The starter schema lives in `db/schema.sql` and defines three tables:

| Table      | Columns                                                                |
|------------|------------------------------------------------------------------------|
| `users`    | id, name, email (unique), password_hash, created_at                    |
| `sessions` | id, user_id (FK→users), token (unique), created_at, expires_at         |
| `posts`    | id, user_id (FK→users), title, body, created_at, updated_at            |

All `CREATE TABLE` and `CREATE INDEX` statements use `IF NOT EXISTS`, so the script is safe to re-run.

## Applying the migration

### Via npm script (recommended)

```bash
npm run db:migrate
```

This runs `psql "$DATABASE_URL" -f db/schema.sql`.

### Manually

```bash
psql "$DATABASE_URL" -f db/schema.sql
```

### Verify the schema was applied

```bash
psql "$DATABASE_URL" -c "\dt users sessions posts"
```

Expected output: three rows listing `users`, `sessions`, and `posts`.

## Connecting from application code

### Node.js — `pg`

```ts
import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const { rows } = await pool.query("SELECT * FROM users LIMIT 10");
```

### Node.js — `postgres` (postgres.js)

```ts
import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL!);
const users = await sql`SELECT * FROM users LIMIT 10`;
```

### Node.js — Drizzle ORM (PostgreSQL dialect)

```ts
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);
```
