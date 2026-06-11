import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import {
  pgTable,
  serial,
  text,
  varchar,
  integer,
  timestamp,
  boolean,
  index,
} from "drizzle-orm/pg-core";
import { eq, lt, gt, and, desc, sql } from "drizzle-orm";

// ── Schema ─────────────────────────────────────────────────────────────────

export const pgUsers = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name"),
  email: varchar("email", { length: 320 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  openId: varchar("open_id", { length: 64 }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const pgSessions = pgTable(
  "sessions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => pgUsers.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    index("idx_sessions_user_id").on(t.userId),
    index("idx_sessions_expires_at").on(t.expiresAt),
  ]
);

export const pgPosts = pgTable(
  "posts",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => pgUsers.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("idx_posts_user_id").on(t.userId)]
);

export const pgInviteCodes = pgTable("invite_codes", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 64 }).notNull().unique(),
  usesLeft: integer("uses_left").notNull().default(1),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  label: varchar("label", { length: 255 }),
  isUsed: boolean("is_used").notNull().default(false),
  usedBy: varchar("used_by", { length: 64 }),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdBy: varchar("created_by", { length: 64 }),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type PgUser = typeof pgUsers.$inferSelect;
export type InsertPgUser = typeof pgUsers.$inferInsert;
export type PgSession = typeof pgSessions.$inferSelect;
export type InsertPgSession = typeof pgSessions.$inferInsert;
export type PgPost = typeof pgPosts.$inferSelect;
export type InsertPgPost = typeof pgPosts.$inferInsert;
export type PgInviteCode = typeof pgInviteCodes.$inferSelect;
export type InsertPgInviteCode = typeof pgInviteCodes.$inferInsert;

// ── Connection ─────────────────────────────────────────────────────────────

let _pool: Pool | null = null;
let _pgDb: ReturnType<typeof drizzle> | null = null;

function getPgPool(): Pool {
  if (!_pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error(
        "[PostgreSQL] DATABASE_URL is not set. " +
          "Provision a PostgreSQL database and ensure DATABASE_URL is available in the environment."
      );
    }
    _pool = new Pool({ connectionString });
    _pool.on("error", (err: Error) => {
      console.error("[PostgreSQL] Unexpected pool error:", err.message);
    });
  }
  return _pool;
}

export function getPgDb() {
  if (!_pgDb) {
    _pgDb = drizzle(getPgPool());
  }
  return _pgDb;
}

/**
 * Validates the PostgreSQL connection by executing a lightweight query.
 * Called once at server startup — logs clearly and throws if the DB is
 * unreachable or DATABASE_URL is missing.
 */
export async function validatePgConnection(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "[PostgreSQL] DATABASE_URL is not set. " +
        "Set this environment variable before starting the server."
    );
  }
  try {
    const db = getPgDb();
    await db.execute("SELECT 1" as any);
    console.log("[PostgreSQL] Connection validated successfully.");
  } catch (err: any) {
    console.error("[PostgreSQL] Failed to connect:", err.message);
    throw err;
  }
}

// ── User helpers ────────────────────────────────────────────────────────────

/**
 * Insert a new PG user with a real password hash.
 * Throws a PostgreSQL unique-constraint error (code "23505") if a row with
 * that email already exists — callers must handle that case explicitly.
 * The old upsert-on-conflict behaviour has been removed because it allowed an
 * attacker to overwrite the password of an existing account without proving
 * ownership of the email address.
 *
 * `openId` binds this credential row to the specific main-table user record
 * created during the same signup, making login identity resolution deterministic.
 */
export async function insertPgUserPassword(opts: {
  email: string;
  name?: string | null;
  passwordHash: string;
  openId?: string | null;
}): Promise<PgUser> {
  const db = getPgDb();
  const rows = await db
    .insert(pgUsers)
    .values({
      email: opts.email,
      name: opts.name ?? null,
      passwordHash: opts.passwordHash,
      openId: opts.openId ?? null,
    })
    .returning();
  return rows[0];
}

export async function getPgUsers(): Promise<PgUser[]> {
  const db = getPgDb();
  return db.select().from(pgUsers).orderBy(desc(pgUsers.createdAt));
}

export async function getPgUserById(id: number): Promise<PgUser | undefined> {
  const db = getPgDb();
  const rows = await db
    .select()
    .from(pgUsers)
    .where(eq(pgUsers.id, id))
    .limit(1);
  return rows[0];
}

export async function getPgUserByEmail(
  email: string
): Promise<PgUser | undefined> {
  const db = getPgDb();
  const rows = await db
    .select()
    .from(pgUsers)
    .where(eq(pgUsers.email, email))
    .limit(1);
  return rows[0];
}

/**
 * Looks up a PG credential row by the main-table openId that was stored at
 * account creation.  Used in loginWithPassword to achieve deterministic
 * identity binding without relying on a non-unique email lookup.
 */
export async function getPgUserByOpenId(
  openId: string
): Promise<PgUser | undefined> {
  const db = getPgDb();
  const rows = await db
    .select()
    .from(pgUsers)
    .where(eq(pgUsers.openId, openId))
    .limit(1);
  return rows[0];
}

/**
 * Atomically claims an invite code and inserts the PG credential row inside
 * a single database transaction.  If the invite claim fails (code exhausted,
 * inactive, or expired) the transaction rolls back before any credential row
 * is written.  If the credential insert fails (e.g. duplicate-email constraint
 * 23505) the transaction also rolls back, restoring the invite's use count.
 *
 * Callers should interpret thrown errors as follows:
 *   err.message === "INVITE_INVALID" → invite no longer usable
 *   err.code    === "23505"          → email already registered
 *   anything else                   → unexpected server error
 */
export async function setupAccountInPgTransaction(opts: {
  inviteCode: string;
  userId: string;
  email: string;
  name: string | null;
  passwordHash: string;
}): Promise<PgUser> {
  const db = getPgDb();
  const now = new Date();

  return db.transaction(async (tx) => {
    // Step 1: atomically claim the invite (validate + decrement in one UPDATE).
    const claimRows = await tx
      .update(pgInviteCodes)
      .set({
        usesLeft: sql`${pgInviteCodes.usesLeft} - 1`,
        usedBy: opts.userId,
        usedAt: now,
        isUsed: sql`CASE WHEN ${pgInviteCodes.usesLeft} - 1 <= 0 THEN true ELSE ${pgInviteCodes.isUsed} END`,
      })
      .where(
        and(
          eq(pgInviteCodes.code, opts.inviteCode),
          eq(pgInviteCodes.active, true),
          gt(pgInviteCodes.usesLeft, 0),
          sql`(${pgInviteCodes.expiresAt} IS NULL OR ${pgInviteCodes.expiresAt} >= ${now})`
        )
      )
      .returning({ id: pgInviteCodes.id });

    if (claimRows.length === 0) {
      // Throwing inside the transaction callback triggers an automatic rollback.
      throw Object.assign(new Error("Invite code is invalid or has no uses remaining"), {
        message: "INVITE_INVALID",
      });
    }

    // Step 2: insert the credential row.  A duplicate-email unique-constraint
    // violation (code 23505) throws automatically and rolls back the invite claim.
    const userRows = await tx
      .insert(pgUsers)
      .values({
        email: opts.email,
        name: opts.name,
        passwordHash: opts.passwordHash,
        openId: opts.userId,
      })
      .returning();

    return userRows[0];
  });
}

export async function createPgUser(data: InsertPgUser): Promise<PgUser> {
  const db = getPgDb();
  const rows = await db.insert(pgUsers).values(data).returning();
  return rows[0];
}

/**
 * Finds or creates a PG users row for an authenticated app user.
 * The app's primary auth uses the MySQL/tRPC layer; this ensures a matching
 * row exists in PostgreSQL so FK constraints on posts.user_id are satisfied.
 * OAuth/JWT users don't have a real password_hash, so a sentinel value is
 * stored — this row is never used for password auth.
 */
export async function ensurePgUser(opts: {
  email: string;
  name?: string | null;
}): Promise<PgUser> {
  const db = getPgDb();
  const existing = await db
    .select()
    .from(pgUsers)
    .where(eq(pgUsers.email, opts.email))
    .limit(1);
  if (existing.length > 0) return existing[0];
  const rows = await db
    .insert(pgUsers)
    .values({
      email: opts.email,
      name: opts.name ?? null,
      passwordHash: "managed_by_app_auth",
    })
    .returning();
  return rows[0];
}

// ── Post helpers ────────────────────────────────────────────────────────────

export async function getPgPosts(limit = 50): Promise<PgPost[]> {
  const db = getPgDb();
  return db
    .select()
    .from(pgPosts)
    .orderBy(desc(pgPosts.createdAt))
    .limit(limit);
}

export async function getPgPostById(id: number): Promise<PgPost | undefined> {
  const db = getPgDb();
  const rows = await db
    .select()
    .from(pgPosts)
    .where(eq(pgPosts.id, id))
    .limit(1);
  return rows[0];
}

export async function getPgPostsByUser(userId: number): Promise<PgPost[]> {
  const db = getPgDb();
  return db
    .select()
    .from(pgPosts)
    .where(eq(pgPosts.userId, userId))
    .orderBy(desc(pgPosts.createdAt));
}

export async function createPgPost(data: InsertPgPost): Promise<PgPost> {
  const db = getPgDb();
  const rows = await db.insert(pgPosts).values(data).returning();
  return rows[0];
}

export async function deletePgPost(id: number): Promise<void> {
  const db = getPgDb();
  await db.delete(pgPosts).where(eq(pgPosts.id, id));
}

// ── Session helpers ─────────────────────────────────────────────────────────

export async function createPgSession(
  data: InsertPgSession
): Promise<PgSession> {
  const db = getPgDb();
  const rows = await db.insert(pgSessions).values(data).returning();
  return rows[0];
}

export async function getPgSessionByToken(
  token: string
): Promise<PgSession | undefined> {
  const db = getPgDb();
  const rows = await db
    .select()
    .from(pgSessions)
    .where(and(eq(pgSessions.token, token), gt(pgSessions.expiresAt, new Date())))
    .limit(1);
  return rows[0];
}

export async function deletePgSession(token: string): Promise<void> {
  const db = getPgDb();
  await db.delete(pgSessions).where(eq(pgSessions.token, token));
}

/**
 * Extends the expiry of a still-valid session (sliding expiry). Only updates
 * rows whose `expires_at` is still in the future, so an already-expired/revoked
 * session cannot be silently resurrected. Returns the updated row, or undefined
 * if no matching active session was found.
 */
export async function extendPgSession(
  token: string,
  expiresAt: Date
): Promise<PgSession | undefined> {
  const db = getPgDb();
  const rows = await db
    .update(pgSessions)
    .set({ expiresAt })
    .where(and(eq(pgSessions.token, token), gt(pgSessions.expiresAt, new Date())))
    .returning();
  return rows[0];
}

/**
 * Deletes all sessions whose `expires_at` is in the past.
 * Safe to call at startup and on a recurring interval.
 * Returns the number of rows deleted.
 */
export async function deleteExpiredPgSessions(): Promise<number> {
  const db = getPgDb();
  const now = new Date();
  const result = await db
    .delete(pgSessions)
    .where(lt(pgSessions.expiresAt, now))
    .returning({ id: pgSessions.id });
  return result.length;
}

// ── Invite code helpers ──────────────────────────────────────────────────────

export async function createInviteCode(
  data: InsertPgInviteCode
): Promise<PgInviteCode> {
  const db = getPgDb();
  const rows = await db.insert(pgInviteCodes).values(data).returning();
  return rows[0];
}

export async function getInviteCodeByCode(
  code: string
): Promise<PgInviteCode | undefined> {
  const db = getPgDb();
  const rows = await db
    .select()
    .from(pgInviteCodes)
    .where(eq(pgInviteCodes.code, code))
    .limit(1);
  return rows[0];
}

export async function validateInviteCode(
  code: string
): Promise<{ valid: boolean; reason?: string }> {
  const invite = await getInviteCodeByCode(code);
  if (!invite) return { valid: false, reason: "Code not found" };
  if (!invite.active) return { valid: false, reason: "Code has been deactivated" };
  if (invite.usesLeft <= 0) return { valid: false, reason: "Code has no uses remaining" };
  if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
    return { valid: false, reason: "Code has expired" };
  }
  return { valid: true };
}

export async function consumeInviteCode(
  code: string,
  userId: string
): Promise<void> {
  const db = getPgDb();
  await db
    .update(pgInviteCodes)
    .set({
      usesLeft: sql`${pgInviteCodes.usesLeft} - 1`,
      usedBy: userId,
      usedAt: new Date(),
      isUsed: sql`CASE WHEN ${pgInviteCodes.usesLeft} - 1 <= 0 THEN true ELSE ${pgInviteCodes.isUsed} END`,
    })
    .where(eq(pgInviteCodes.code, code));
}

/**
 * Atomically validates and claims one use of an invite code in a single
 * conditional UPDATE.  The WHERE clause enforces all validity rules
 * (active, uses_left > 0, not expired) so concurrent calls with the same
 * code cannot both succeed — there is no window between a read and a write.
 *
 * Returns { claimed: true } on success, or { claimed: false, reason } if the
 * code does not exist, is inactive, is exhausted, or has expired.
 */
export async function claimInviteCode(
  code: string,
  userId: string
): Promise<{ claimed: boolean; reason?: string }> {
  const db = getPgDb();
  const now = new Date();
  const rows = await db
    .update(pgInviteCodes)
    .set({
      usesLeft: sql`${pgInviteCodes.usesLeft} - 1`,
      usedBy: userId,
      usedAt: now,
      isUsed: sql`CASE WHEN ${pgInviteCodes.usesLeft} - 1 <= 0 THEN true ELSE ${pgInviteCodes.isUsed} END`,
    })
    .where(
      and(
        eq(pgInviteCodes.code, code),
        eq(pgInviteCodes.active, true),
        gt(pgInviteCodes.usesLeft, 0),
        sql`(${pgInviteCodes.expiresAt} IS NULL OR ${pgInviteCodes.expiresAt} >= ${now})`
      )
    )
    .returning({ id: pgInviteCodes.id });

  if (rows.length === 0) {
    return { claimed: false, reason: "Invite code is invalid or has no uses remaining" };
  }
  return { claimed: true };
}

export async function deactivateInviteCode(code: string): Promise<void> {
  const db = getPgDb();
  await db
    .update(pgInviteCodes)
    .set({ active: false })
    .where(eq(pgInviteCodes.code, code));
}

export async function getAllInviteCodes(): Promise<PgInviteCode[]> {
  const db = getPgDb();
  return db.select().from(pgInviteCodes).orderBy(desc(pgInviteCodes.createdAt));
}
