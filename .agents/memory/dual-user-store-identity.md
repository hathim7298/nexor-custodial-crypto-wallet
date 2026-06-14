---
name: unified auth identity in PostgreSQL
description: Auth identity now lives entirely in Postgres; ctx.user IS the pgUsers row and ctx.user.id === pgUsers.id. Historical dual-store hazard explained below.
---

# Auth identity is unified in PostgreSQL

There used to be two `users` tables linked only by `openId`/`email`: a legacy MySQL-style auth store (`server/db.ts` / `drizzle/schema.ts`) and the live Postgres feature store (`server/pgDb.ts` `pgUsers`). The MySQL layer was dead in this env (no `MYSQL_DATABASE_URL` → `getDb()` returned null → auth helpers were no-ops), so OAuth never persisted users.

**Current state:** `server/db.ts` and `drizzle/schema.ts` are deleted. `sdk.authenticateRequest` resolves users against Postgres by session openId (`getPgUserByOpenId`) and **fails closed** (throws `ForbiddenError`) if no row exists — there is no lazy user creation at auth time. `ctx.user` IS the `pgUsers` row (minus `passwordHash`), so **`ctx.user.id` now equals `pgUsers.id`** — the old "never pass ctx.user.id to a PG helper" hazard no longer applies.

**Still true / how to apply:**
- `resolvePgUserId(ctx)` in `server/routers.ts` is kept and still resolves via `ensurePgUser({email})`. It returns the same row as `ctx.user.id` now, but the email-based lookup is a harmless, defensive single source of truth. Unit tests that mock `./pgDb` wholesale must still mock `ensurePgUser` to return `{ id }`.
- `pgUsers.openId` is a **nullable** column (lazily-created shadow rows via `ensurePgUser` omit it), but the `AuthenticatedUser` auth view narrows `openId` to a guaranteed `string` — `toAuthenticatedUser` throws `ForbiddenError` if it's missing, since every authenticated principal is resolved by a non-empty session openId.
- New users are created only by the password/invite onboarding flow (`ensurePgUser` / `setupAccount`), never lazily at auth time. The first admin is seeded via the secret-token email+password bootstrap (see owner-admin-bootstrap).
