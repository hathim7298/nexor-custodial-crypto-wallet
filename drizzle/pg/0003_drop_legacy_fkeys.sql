-- Drop legacy foreign key constraints left over from the old db/schema.sql.
-- The Drizzle-managed constraints (sessions_user_id_users_id_fk,
-- posts_user_id_users_id_fk) are the source of truth; the legacy *_fkey
-- duplicates are redundant. Guarded with IF EXISTS so this is idempotent and
-- safe in environments where the legacy constraints were never created.
ALTER TABLE "sessions" DROP CONSTRAINT IF EXISTS "sessions_user_id_fkey";--> statement-breakpoint
ALTER TABLE "posts" DROP CONSTRAINT IF EXISTS "posts_user_id_fkey";
