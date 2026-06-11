---
name: dual-user-store identity mapping
description: ctx.user.id is the legacy auth-store id, NOT the Postgres users.id; resolve by openId/email before any PG feature read/write.
---

# Dual user-store identity mapping

There are two `users` tables linked only by the shared `openId` (and unique `email`):
- The legacy auth store (`server/db.ts` / `drizzle/schema.ts`) — its serial id is what ends up in `ctx.user.id` (set in `sdk.authenticateRequest` → `db.getUserByOpenId`).
- The live Postgres feature store (`server/pgDb.ts` `pgUsers`) — its own serial id keys every feature table (KYC, balances, trades, notifications, device tokens).

**Rule:** Never pass `ctx.user.id` into a PostgreSQL feature helper. For self-service procedures, resolve the caller to their PG row first (the `resolvePgUserId` helper in `server/routers.ts` calls `ensurePgUser({email,name})`, which finds-or-creates by email and returns `pgUsers.id`). Admin procedures are fine passing an input `userId` because the admin lists (`getAllUsers`/`getAllKycSubmissions`/`getAllBalancesWithUsers`) already return `pgUsers.id`.

**Why:** `ctx.user.id` and `pgUsers.id` are different serials. Using the auth id directly silently writes/reads the wrong rows — KYC submissions never show in admin (inner join on `pgUsers.id` drops them), `kycStatus` never flips, trading gate stays `"none"`. A code review caught this; it is not visible from a passing build.

**How to apply:** Any new self-service tRPC procedure touching a PG feature table must call `resolvePgUserId(ctx)` (or `ensurePgUser`) instead of `ctx.user.id`. When unit tests mock `./pgDb` wholesale, they must also mock `ensurePgUser` to return `{ id }`, or every self-service procedure throws.
