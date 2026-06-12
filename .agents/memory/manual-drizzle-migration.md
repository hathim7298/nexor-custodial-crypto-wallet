---
name: manual drizzle migration
description: How to author a hand-written drizzle/pg migration that drizzle-kit generate won't produce
---

Some DB changes (e.g. dropping legacy constraints that were never part of
Drizzle's model) cannot be produced by `drizzle-kit generate` because the
schema model in `server/pgDb.ts` doesn't reference them. To capture such a
change as a tracked migration:

1. Write the SQL file `drizzle/pg/NNNN_<name>.sql` by hand. Use idempotent
   guards (`DROP CONSTRAINT IF EXISTS`, etc.) and `--> statement-breakpoint`
   between statements.
2. Create `drizzle/pg/meta/NNNN_snapshot.json` by copying the previous
   snapshot, then set a fresh `id` (new UUID) and `prevId` (the previous
   snapshot's `id`). If the change isn't reflected in Drizzle's model, the
   table/column body stays identical to the previous snapshot — that is
   expected and correct.
3. Append an entry to `drizzle/pg/meta/_journal.json` (next `idx`, matching
   `tag`, a `when` > the last entry, `version: "7"`, `breakpoints: true`).
4. Apply + register with `npm run db:migrate`.

**Why:** the journal + snapshot must stay consistent or `drizzle-kit migrate`
and `generate` misbehave. A snapshot identical to the previous one keeps
`npm run db:generate` reporting "No schema changes" afterward, which is the
acceptance signal that the manual migration didn't desync the model.
