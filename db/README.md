# Database

Replit's built-in PostgreSQL database is provisioned for this project. Connection details are available via individual `PG*` environment variables (set automatically by Replit).

> **Important:** The application's existing `DATABASE_URL` secret is reserved for the **MySQL** connection used by `server/db.ts` and Drizzle ORM. Do **not** use `DATABASE_URL` for the PostgreSQL starter schema — use the `PG*` variables (or construct a connection string from them) as shown below.

## PostgreSQL environment variables

| Variable      | Description               |
|---------------|---------------------------|
| `PGHOST`      | Database host             |
| `PGPORT`      | Port (default 5432)       |
| `PGUSER`      | Username                  |
| `PGPASSWORD`  | Password                  |
| `PGDATABASE`  | Database name             |

You can build a connection string from these at runtime:

```
postgresql://$PGUSER:$PGPASSWORD@$PGHOST:$PGPORT/$PGDATABASE
```

## Schema

The starter schema lives in `db/schema.sql` and defines three tables:

| Table      | Columns                                                                 |
|------------|-------------------------------------------------------------------------|
| `users`    | id, name, email (unique), password_hash, created_at                     |
| `sessions` | id, user_id (FK→users), token (unique), created_at, expires_at          |
| `posts`    | id, user_id (FK→users), title, body, created_at, updated_at             |

All `CREATE TABLE` and `CREATE INDEX` statements use `IF NOT EXISTS`, so the script is safe to re-run.

### Applying the migration

```bash
psql "postgresql://$PGUSER:$PGPASSWORD@$PGHOST:$PGPORT/$PGDATABASE" -f db/schema.sql
```

Or, if the `psql` client uses the `PG*` variables automatically:

```bash
psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" -f db/schema.sql
```

### Verify the schema was applied

```bash
psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" \
  -c "\dt users sessions posts"
```

Expected output lists `users`, `sessions`, and `posts`.

## Connecting from application code

### Node.js — `pg` (using PG* env vars, which `pg` picks up automatically)

```ts
import { Pool } from "pg";

// pg reads PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE automatically
const pool = new Pool();

// Or explicitly construct the URL to avoid DATABASE_URL collision:
const pgUrl = `postgresql://${process.env.PGUSER}:${process.env.PGPASSWORD}` +
              `@${process.env.PGHOST}:${process.env.PGPORT}/${process.env.PGDATABASE}`;
const pool2 = new Pool({ connectionString: pgUrl });

const { rows } = await pool.query("SELECT * FROM users LIMIT 10");
```

### Node.js — `postgres` (postgres.js)

```ts
import postgres from "postgres";

const pgUrl = `postgresql://${process.env.PGUSER}:${process.env.PGPASSWORD}` +
              `@${process.env.PGHOST}:${process.env.PGPORT}/${process.env.PGDATABASE}`;
const sql = postgres(pgUrl);

const users = await sql`SELECT * FROM users LIMIT 10`;
```

### Node.js — Drizzle ORM (PostgreSQL dialect)

```ts
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

// pg picks up PG* vars automatically
const pool = new Pool();
const db = drizzle(pool);
```

> **Note:** `server/db.ts` uses Drizzle with the **MySQL** dialect. The PostgreSQL starter schema is independent; keep the two databases separate.
