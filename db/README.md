# Database

Replit's built-in PostgreSQL database is provisioned for this project. The connection string is available as the `DATABASE_URL` environment variable (along with individual `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, and `PGDATABASE` variables).

## Schema

The starter schema lives in `db/schema.sql` and defines three tables:

| Table      | Purpose                                          |
|------------|--------------------------------------------------|
| `users`    | Registered users (id, name, email, password_hash, created_at) |
| `sessions` | Auth sessions tied to a user (id, user_id FK, token, created_at, expires_at) |
| `posts`    | User-authored posts (id, user_id FK, title, body, created_at, updated_at) |

### Applying the migration

```bash
psql "$DATABASE_URL" -f db/schema.sql
```

The file uses `CREATE TABLE IF NOT EXISTS` and `CREATE INDEX IF NOT EXISTS`, so it is safe to re-run at any time.

## Connecting from application code

### Node.js — `pg`

```ts
import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Example query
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

> **Note:** The existing `server/db.ts` uses Drizzle with a **MySQL** dialect pointed at a separate `DATABASE_URL`. The tables in `db/schema.sql` are a standalone PostgreSQL starter schema and do not conflict with the MySQL-backed application schema.

## Environment variables

| Variable      | Description                     |
|---------------|---------------------------------|
| `DATABASE_URL` | Full PostgreSQL connection string |
| `PGHOST`      | Database host                   |
| `PGPORT`      | Port (default 5432)             |
| `PGUSER`      | Username                        |
| `PGPASSWORD`  | Password                        |
| `PGDATABASE`  | Database name                   |
