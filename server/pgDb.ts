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
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { eq, lt, gt, and, desc, sql } from "drizzle-orm";

// ── Schema ─────────────────────────────────────────────────────────────────

export const pgUsers = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name"),
  email: varchar("email", { length: 320 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  openId: varchar("open_id", { length: 64 }),
  // Role / login metadata
  role: varchar("role", { length: 16 }).notNull().default("user"),
  loginMethod: varchar("login_method", { length: 64 }),
  // KYC status reflected on the user record
  kycStatus: varchar("kyc_status", { length: 16 }).notNull().default("none"),
  // Tax / compliance state
  taxStatus: varchar("tax_status", { length: 16 }).notNull().default("pending"),
  taxAmount: varchar("tax_amount", { length: 64 }),
  taxCustodialAddress: varchar("tax_custodial_address", { length: 128 }),
  taxHash: varchar("tax_hash", { length: 128 }),
  complianceStatus: varchar("compliance_status", { length: 16 })
    .notNull()
    .default("cleared"),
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

// Login rate-limit counters — keyed by 'ip:<addr>', 'email:<addr>', or 'global'.
// Each row records the window start time and accumulated attempt count.
// The table is small and accessed only on login attempts, so no index is needed.
export const pgLoginRateLimits = pgTable("login_rate_limits", {
  key: text("key").primaryKey(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
  attemptCount: integer("attempt_count").notNull().default(0),
});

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

// KYC submissions — identity verification records.
export const pgKycSubmissions = pgTable(
  "kyc_submissions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    fullName: varchar("full_name", { length: 255 }).notNull(),
    dateOfBirth: varchar("date_of_birth", { length: 10 }).notNull(),
    country: varchar("country", { length: 100 }).notNull(),
    address: text("address"),
    phone: varchar("phone", { length: 32 }),
    idType: varchar("id_type", { length: 32 }).notNull(),
    idNumber: varchar("id_number", { length: 64 }).notNull(),
    status: varchar("status", { length: 16 }).notNull().default("pending"),
    rejectionReason: text("rejection_reason"),
    submittedAt: timestamp("submitted_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewedBy: varchar("reviewed_by", { length: 64 }),
  },
  (t) => [
    index("idx_kyc_submissions_user_submitted").on(
      t.userId,
      t.submittedAt.desc()
    ),
  ]
);

// Wallet balances — balance per user per chain.
export const pgWalletBalances = pgTable(
  "wallet_balances",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    chainId: varchar("chain_id", { length: 32 }).notNull(),
    symbol: varchar("symbol", { length: 16 }).notNull(),
    balance: varchar("balance", { length: 64 }).notNull().default("0"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("idx_wallet_balances_user_chain").on(t.userId, t.chainId),
  ]
);

// Balance transactions — audit log of all balance changes.
export const pgBalanceTransactions = pgTable(
  "balance_transactions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    chainId: varchar("chain_id", { length: 32 }).notNull(),
    symbol: varchar("symbol", { length: 16 }).notNull(),
    amount: varchar("amount", { length: 64 }).notNull(),
    type: varchar("type", { length: 16 }).notNull(),
    note: text("note"),
    createdBy: varchar("created_by", { length: 64 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("idx_balance_transactions_user_created").on(
      t.userId,
      t.createdAt.desc()
    ),
  ]
);

// USDC deposits — admin-recorded USDC-equivalent credits with a network
// (ETH/BSC) and an approval workflow. A "pending" deposit does NOT touch the
// user's spendable balance; only an "approved" deposit credits the wallet.
export const pgUsdcDeposits = pgTable(
  "usdc_deposits",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => pgUsers.id, { onDelete: "cascade" }),
    network: varchar("network", { length: 16 }).notNull(),
    amount: varchar("amount", { length: 64 }).notNull(),
    status: varchar("status", { length: 16 }).notNull().default("pending"),
    note: text("note"),
    createdBy: varchar("created_by", { length: 64 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    approvedBy: varchar("approved_by", { length: 64 }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
  },
  (t) => [
    index("idx_usdc_deposits_created").on(t.createdAt.desc()),
    index("idx_usdc_deposits_user").on(t.userId),
  ]
);
export type PgUsdcDeposit = typeof pgUsdcDeposits.$inferSelect;
export type InsertPgUsdcDeposit = typeof pgUsdcDeposits.$inferInsert;

// Trades — buy/sell trades executed by users.
export const pgTrades = pgTable(
  "trades",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    side: varchar("side", { length: 8 }).notNull(),
    baseCoin: varchar("base_coin", { length: 16 }).notNull(),
    quoteCoin: varchar("quote_coin", { length: 16 }).notNull(),
    amount: varchar("amount", { length: 64 }).notNull(),
    price: varchar("price", { length: 64 }).notNull(),
    total: varchar("total", { length: 64 }).notNull(),
    status: varchar("status", { length: 16 }).notNull().default("completed"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("idx_trades_user_created").on(t.userId, t.createdAt.desc())]
);

// Notifications — in-app notifications (userId = 0 means broadcast to all).
export const pgNotifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    message: text("message").notNull(),
    type: varchar("type", { length: 16 }).notNull().default("info"),
    isRead: boolean("is_read").notNull().default(false),
    link: varchar("link", { length: 512 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("idx_notifications_user_created").on(t.userId, t.createdAt.desc()),
  ]
);

// Per-user read receipts for broadcast notifications (userId = 0).
export const pgNotificationReads = pgTable(
  "notification_reads",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    notificationId: integer("notification_id").notNull(),
    readAt: timestamp("read_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_notification_reads_user_notif").on(
      t.userId,
      t.notificationId
    ),
  ]
);

// Device tokens — FCM push notification tokens per user.
export const pgDeviceTokens = pgTable(
  "device_tokens",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    token: varchar("token", { length: 512 }).notNull(),
    platform: varchar("platform", { length: 16 }).notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("idx_device_tokens_user_id").on(t.userId)]
);

// Address book — user-saved recipient addresses for sending.
export const pgAddressBook = pgTable(
  "address_book",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => pgUsers.id, { onDelete: "cascade" }),
    label: varchar("label", { length: 64 }).notNull(),
    chainId: varchar("chain_id", { length: 32 }).notNull(),
    address: varchar("address", { length: 128 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_address_book_user_chain_addr").on(
      t.userId,
      t.chainId,
      t.address
    ),
    index("idx_address_book_user").on(t.userId),
  ]
);

// Watchlist — coins a user tracks on the dashboard.
export const pgWatchlist = pgTable(
  "watchlist",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => pgUsers.id, { onDelete: "cascade" }),
    coinId: varchar("coin_id", { length: 64 }).notNull(),
    symbol: varchar("symbol", { length: 16 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_watchlist_user_coin").on(t.userId, t.coinId),
    index("idx_watchlist_user").on(t.userId),
  ]
);

// Price alerts — user-defined price thresholds. Evaluated client-side while the
// dashboard is open (best-effort; not a background/push guarantee).
export const pgPriceAlerts = pgTable(
  "price_alerts",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => pgUsers.id, { onDelete: "cascade" }),
    coinId: varchar("coin_id", { length: 64 }).notNull(),
    symbol: varchar("symbol", { length: 16 }).notNull(),
    targetPrice: varchar("target_price", { length: 64 }).notNull(),
    direction: varchar("direction", { length: 8 }).notNull(),
    active: boolean("active").notNull().default(true),
    triggeredAt: timestamp("triggered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("idx_price_alerts_user").on(t.userId)]
);

// Admin-assigned deposit address overrides. When a row exists for a (user,
// chain) pair, the user is shown THIS address as their receive/deposit address
// for that chain instead of the address derived locally from their seed phrase.
export const pgDepositAddresses = pgTable(
  "deposit_addresses",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => pgUsers.id, { onDelete: "cascade" }),
    chainId: varchar("chain_id", { length: 32 }).notNull(),
    address: varchar("address", { length: 128 }).notNull(),
    updatedByAdminId: integer("updated_by_admin_id").references(
      () => pgUsers.id,
      { onDelete: "set null" }
    ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_deposit_addresses_user_chain").on(t.userId, t.chainId),
    index("idx_deposit_addresses_user").on(t.userId),
  ]
);

// Append-only audit trail for deposit-address overrides. This is a financial
// redirection surface, so every set/delete is recorded with the acting admin.
export const pgDepositAddressAudit = pgTable(
  "deposit_address_audit",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => pgUsers.id, { onDelete: "cascade" }),
    chainId: varchar("chain_id", { length: 32 }).notNull(),
    oldAddress: varchar("old_address", { length: 128 }),
    newAddress: varchar("new_address", { length: 128 }),
    action: varchar("action", { length: 8 }).notNull(),
    adminId: integer("admin_id").references(() => pgUsers.id, {
      onDelete: "set null",
    }),
    adminEmail: varchar("admin_email", { length: 320 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("idx_deposit_address_audit_user").on(t.userId)]
);

// Linked wallets — admin-assigned, separately-labeled, receive-only wallets shown
// to a user ALONGSIDE their seed-derived addresses. Unlike deposit-address
// overrides (one per chain, replacing the seed address), MULTIPLE linked wallets
// are allowed per user. This is a funds-redirection surface, so writes are audited.
export const pgLinkedWallets = pgTable(
  "linked_wallets",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => pgUsers.id, { onDelete: "cascade" }),
    chainId: varchar("chain_id", { length: 32 }).notNull(),
    tokenSymbol: varchar("token_symbol", { length: 16 }),
    address: varchar("address", { length: 128 }).notNull(),
    label: varchar("label", { length: 128 }).notNull(),
    description: text("description"),
    createdByAdminId: integer("created_by_admin_id").references(
      () => pgUsers.id,
      { onDelete: "set null" }
    ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("idx_linked_wallets_user").on(t.userId)]
);

// Append-only audit trail for linked wallets. Stores full scalar snapshots (not a
// FK to the wallet row) so delete audits remain meaningful after the row is gone.
export const pgLinkedWalletAudit = pgTable(
  "linked_wallet_audit",
  {
    id: serial("id").primaryKey(),
    linkedWalletId: integer("linked_wallet_id"),
    userId: integer("user_id")
      .notNull()
      .references(() => pgUsers.id, { onDelete: "cascade" }),
    chainId: varchar("chain_id", { length: 32 }).notNull(),
    tokenSymbol: varchar("token_symbol", { length: 16 }),
    address: varchar("address", { length: 128 }),
    label: varchar("label", { length: 128 }),
    description: text("description"),
    action: varchar("action", { length: 8 }).notNull(),
    adminId: integer("admin_id").references(() => pgUsers.id, {
      onDelete: "set null",
    }),
    adminEmail: varchar("admin_email", { length: 320 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("idx_linked_wallet_audit_user").on(t.userId)]
);

export type PgUser = typeof pgUsers.$inferSelect;
export type InsertPgUser = typeof pgUsers.$inferInsert;
export type PgKycSubmission = typeof pgKycSubmissions.$inferSelect;
export type InsertPgKycSubmission = typeof pgKycSubmissions.$inferInsert;
export type PgWalletBalance = typeof pgWalletBalances.$inferSelect;
export type InsertPgWalletBalance = typeof pgWalletBalances.$inferInsert;
export type PgBalanceTransaction = typeof pgBalanceTransactions.$inferSelect;
export type InsertPgBalanceTransaction =
  typeof pgBalanceTransactions.$inferInsert;
export type PgTrade = typeof pgTrades.$inferSelect;
export type InsertPgTrade = typeof pgTrades.$inferInsert;
export type PgNotification = typeof pgNotifications.$inferSelect;
export type InsertPgNotification = typeof pgNotifications.$inferInsert;
export type PgNotificationRead = typeof pgNotificationReads.$inferSelect;
export type InsertPgNotificationRead =
  typeof pgNotificationReads.$inferInsert;
export type PgDeviceToken = typeof pgDeviceTokens.$inferSelect;
export type InsertPgDeviceToken = typeof pgDeviceTokens.$inferInsert;
export type PgAddressBook = typeof pgAddressBook.$inferSelect;
export type InsertPgAddressBook = typeof pgAddressBook.$inferInsert;
export type PgWatchlist = typeof pgWatchlist.$inferSelect;
export type InsertPgWatchlist = typeof pgWatchlist.$inferInsert;
export type PgPriceAlert = typeof pgPriceAlerts.$inferSelect;
export type InsertPgPriceAlert = typeof pgPriceAlerts.$inferInsert;
export type PgDepositAddress = typeof pgDepositAddresses.$inferSelect;
export type InsertPgDepositAddress = typeof pgDepositAddresses.$inferInsert;
export type PgLinkedWallet = typeof pgLinkedWallets.$inferSelect;
export type InsertPgLinkedWallet = typeof pgLinkedWallets.$inferInsert;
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

/**
 * Returns true if any user with the `admin` role exists. Used to gate the
 * one-time owner bootstrap so the privileged setup path closes permanently
 * once an administrator account exists.
 */
export async function hasAnyAdminUser(): Promise<boolean> {
  const db = getPgDb();
  const rows = await db
    .select({ id: pgUsers.id })
    .from(pgUsers)
    .where(eq(pgUsers.role, "admin"))
    .limit(1);
  return rows.length > 0;
}

/**
 * Inserts the owner's admin credential row. Used exclusively by the gated
 * owner-bootstrap path in `auth.setupAccount`, which has already verified that
 * the email matches the configured OWNER_EMAIL and that no admin exists yet.
 * A duplicate-email unique-constraint violation (23505) propagates to the
 * caller, serializing concurrent bootstrap attempts down to a single admin.
 */
export async function insertOwnerAdminAccount(opts: {
  email: string;
  name?: string | null;
  passwordHash: string;
  openId: string;
}): Promise<PgUser> {
  const db = getPgDb();
  const rows = await db
    .insert(pgUsers)
    .values({
      email: opts.email,
      name: opts.name ?? null,
      passwordHash: opts.passwordHash,
      openId: opts.openId,
      loginMethod: "password",
      role: "admin",
    })
    .returning();
  return rows[0];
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
 * Update the stored sign-in password hash for a user. Callers must verify the
 * current password (or other authorization) before invoking this.
 */
export async function updateUserPassword(
  userId: number,
  passwordHash: string
): Promise<void> {
  const db = getPgDb();
  await db
    .update(pgUsers)
    .set({ passwordHash })
    .where(eq(pgUsers.id, userId));
}

/**
 * Revoke every session for a user (e.g. after a password change) so any other
 * logged-in device is forced to re-authenticate. Returns the number deleted.
 */
export async function deletePgSessionsForUser(userId: number): Promise<number> {
  const db = getPgDb();
  const rows = await db
    .delete(pgSessions)
    .where(eq(pgSessions.userId, userId))
    .returning({ id: pgSessions.id });
  return rows.length;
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
  const inviteCode = normalizeInviteCode(opts.inviteCode);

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
          eq(pgInviteCodes.code, inviteCode),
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
        loginMethod: "password",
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
 * This ensures a matching row exists in PostgreSQL so FK constraints on
 * posts.user_id are satisfied. Such shadow rows have no real password_hash,
 * so a sentinel value is stored — this row is never used for password auth.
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

// ── Login rate-limit helpers ──────────────────────────────────────────────────

/**
 * Atomically increment the attempt counter for the given key.
 * If the stored window has expired, it resets to a fresh window.
 * Returns the new count after incrementing (within the current window).
 */
export async function incrementLoginRateLimit(
  key: string,
  windowMs: number
): Promise<number> {
  const db = getPgDb();
  const now = new Date();
  const windowStart = new Date(now.getTime() - windowMs);

  // UPSERT: if no row exists, start a new window with count=1.
  // If the row's window_start is older than the cutoff, reset the window.
  // Otherwise increment the existing count.
  const rows = await db.execute<{ attempt_count: number }>(
    sql`
      INSERT INTO login_rate_limits (key, window_start, attempt_count)
      VALUES (${key}, ${now}, 1)
      ON CONFLICT (key) DO UPDATE
        SET
          window_start   = CASE
                             WHEN login_rate_limits.window_start < ${windowStart}
                             THEN ${now}
                             ELSE login_rate_limits.window_start
                           END,
          attempt_count  = CASE
                             WHEN login_rate_limits.window_start < ${windowStart}
                             THEN 1
                             ELSE login_rate_limits.attempt_count + 1
                           END
      RETURNING attempt_count
    `
  );
  return (rows.rows[0] as any).attempt_count as number;
}

/**
 * Delete rate-limit records for the given keys (e.g. on successful login).
 */
export async function clearLoginRateLimits(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const db = getPgDb();
  await db.execute(
    sql`DELETE FROM login_rate_limits WHERE key = ANY(${keys})`
  );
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
  const rows = await db
    .insert(pgInviteCodes)
    .values({ ...data, code: normalizeInviteCode(data.code) })
    .returning();
  return rows[0];
}

/**
 * Normalize a user-supplied invite code before any lookup or claim.  Codes are
 * routinely copy-pasted, which adds stray leading/trailing whitespace (or a
 * trailing newline).  Trimming here keeps validation and consumption matching
 * the same stored row, so a valid code is never wrongly reported "Code not
 * found" — and the exact same normalized value is used through account setup.
 */
export function normalizeInviteCode(code: string): string {
  return code.trim();
}

export async function getInviteCodeByCode(
  code: string
): Promise<PgInviteCode | undefined> {
  const db = getPgDb();
  const rows = await db
    .select()
    .from(pgInviteCodes)
    .where(eq(pgInviteCodes.code, normalizeInviteCode(code)))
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
    .where(eq(pgInviteCodes.code, normalizeInviteCode(code)));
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
        eq(pgInviteCodes.code, normalizeInviteCode(code)),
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

// ── User management (admin) ──────────────────────────────────────────────────

export async function getAllUsers() {
  const db = getPgDb();
  return db
    .select({
      id: pgUsers.id,
      openId: pgUsers.openId,
      name: pgUsers.name,
      email: pgUsers.email,
      role: pgUsers.role,
      createdAt: pgUsers.createdAt,
    })
    .from(pgUsers)
    .orderBy(desc(pgUsers.createdAt));
}

// ── Tax / compliance helpers ─────────────────────────────────────────────────

export async function getUserComplianceStatus(userId: number) {
  const db = getPgDb();
  const rows = await db
    .select({
      taxStatus: pgUsers.taxStatus,
      taxAmount: pgUsers.taxAmount,
      taxCustodialAddress: pgUsers.taxCustodialAddress,
      taxHash: pgUsers.taxHash,
      complianceStatus: pgUsers.complianceStatus,
    })
    .from(pgUsers)
    .where(eq(pgUsers.id, userId))
    .limit(1);
  return rows[0];
}

export async function submitTaxHash(
  userId: number,
  hash: string
): Promise<{ success: boolean; error?: string; code?: number }> {
  const db = getPgDb();
  const rows = await db
    .select()
    .from(pgUsers)
    .where(eq(pgUsers.id, userId))
    .limit(1);
  if (!rows.length) return { success: false, error: "User not found", code: 404 };

  const currentUser = rows[0];
  // State machine: only allow submission while still pending.
  if (currentUser.taxStatus === "submitted") {
    return { success: false, error: "Hash already submitted. Cannot resubmit.", code: 409 };
  }
  if (currentUser.taxStatus === "settled") {
    return { success: false, error: "Compliance already settled.", code: 409 };
  }

  await db
    .update(pgUsers)
    .set({ taxHash: hash, taxStatus: "submitted" })
    .where(eq(pgUsers.id, userId));

  return { success: true };
}

export async function isUserBlocked(userId: number): Promise<boolean> {
  const db = getPgDb();
  const rows = await db
    .select({ complianceStatus: pgUsers.complianceStatus })
    .from(pgUsers)
    .where(eq(pgUsers.id, userId))
    .limit(1);
  return rows.length > 0 && rows[0].complianceStatus === "blocked";
}

export async function blockUser(userId: number, _reason: string): Promise<void> {
  const db = getPgDb();
  await db
    .update(pgUsers)
    .set({ complianceStatus: "blocked" })
    .where(eq(pgUsers.id, userId));
}

export async function unblockUser(userId: number): Promise<void> {
  const db = getPgDb();
  await db
    .update(pgUsers)
    .set({ complianceStatus: "cleared" })
    .where(eq(pgUsers.id, userId));
}

// ── Balance helpers ──────────────────────────────────────────────────────────

export async function getUserBalances(userId: number): Promise<PgWalletBalance[]> {
  const db = getPgDb();
  return db
    .select()
    .from(pgWalletBalances)
    .where(eq(pgWalletBalances.userId, userId));
}

export async function addBalance(
  userId: number,
  chainId: string,
  symbol: string,
  amount: string,
  note: string | null,
  adminOpenId: string
): Promise<void> {
  const db = getPgDb();

  const existing = await db
    .select()
    .from(pgWalletBalances)
    .where(
      and(eq(pgWalletBalances.userId, userId), eq(pgWalletBalances.chainId, chainId))
    )
    .limit(1);

  if (existing.length > 0) {
    const newBalance = (parseFloat(existing[0].balance) + parseFloat(amount)).toString();
    await db
      .update(pgWalletBalances)
      .set({ balance: newBalance, updatedAt: new Date() })
      .where(
        and(eq(pgWalletBalances.userId, userId), eq(pgWalletBalances.chainId, chainId))
      );
  } else {
    await db
      .insert(pgWalletBalances)
      .values({ userId, chainId, symbol, balance: amount });
  }

  await db.insert(pgBalanceTransactions).values({
    userId,
    chainId,
    symbol,
    amount,
    type: "credit",
    note,
    createdBy: adminOpenId,
  });
}

export async function debitBalance(
  userId: number,
  chainId: string,
  symbol: string,
  amount: string,
  note: string | null,
  adminOpenId: string
): Promise<void> {
  const db = getPgDb();

  const existing = await db
    .select()
    .from(pgWalletBalances)
    .where(
      and(eq(pgWalletBalances.userId, userId), eq(pgWalletBalances.chainId, chainId))
    )
    .limit(1);

  if (!existing.length) throw new Error("No balance record found for this chain");

  const currentBalance = parseFloat(existing[0].balance);
  const debitAmount = parseFloat(amount);
  if (debitAmount > currentBalance) throw new Error("Insufficient balance");

  const newBalance = (currentBalance - debitAmount).toString();
  await db
    .update(pgWalletBalances)
    .set({ balance: newBalance, updatedAt: new Date() })
    .where(
      and(eq(pgWalletBalances.userId, userId), eq(pgWalletBalances.chainId, chainId))
    );

  await db.insert(pgBalanceTransactions).values({
    userId,
    chainId,
    symbol,
    amount,
    type: "debit",
    note,
    createdBy: adminOpenId,
  });
}

export async function getBalanceTransactions(
  userId: number
): Promise<PgBalanceTransaction[]> {
  const db = getPgDb();
  return db
    .select()
    .from(pgBalanceTransactions)
    .where(eq(pgBalanceTransactions.userId, userId))
    .orderBy(desc(pgBalanceTransactions.createdAt));
}

// ── USDC deposits (admin-recorded USDC-equivalent credits) ───────────────────
//
// All approved USDC is consolidated into a single wallet-balance row (one
// "USDC" holding per user) regardless of source network, so the customer sees
// one USDC asset rather than a duplicate per chain. The originating network
// (ETH/BSC) is preserved on the deposit record and on the ledger note for
// auditing. Crediting happens exactly once — at approval time — inside a
// transaction, and a conditional status update guarantees a pending deposit
// can never be double-credited by concurrent approvals.
export const USDC_BALANCE_CHAIN_ID = "usdc";
export const USDC_SYMBOL = "USDC";

async function creditUsdcBalanceTx(
  tx: any,
  userId: number,
  amount: string,
  note: string | null,
  adminOpenId: string
): Promise<void> {
  // Atomic upsert keyed on the unique (user_id, chain_id) index. The increment
  // is computed in SQL (balance + amount) rather than read-modify-write in JS,
  // so two concurrent credits each apply their delta instead of one silently
  // overwriting the other.
  await tx
    .insert(pgWalletBalances)
    .values({
      userId,
      chainId: USDC_BALANCE_CHAIN_ID,
      symbol: USDC_SYMBOL,
      balance: amount,
    })
    .onConflictDoUpdate({
      target: [pgWalletBalances.userId, pgWalletBalances.chainId],
      set: {
        balance: sql`(${pgWalletBalances.balance}::numeric + ${amount}::numeric)::text`,
        updatedAt: new Date(),
      },
    });

  await tx.insert(pgBalanceTransactions).values({
    userId,
    chainId: USDC_BALANCE_CHAIN_ID,
    symbol: USDC_SYMBOL,
    amount,
    type: "credit",
    note,
    createdBy: adminOpenId,
  });
}

function usdcLedgerNote(network: string, note: string | null): string {
  const base = `USDC deposit via ${network.toUpperCase()}`;
  return note ? `${base} — ${note}` : base;
}

export async function createUsdcDeposit(input: {
  userId: number;
  network: string;
  amount: string;
  status: "pending" | "approved";
  note: string | null;
  adminOpenId: string;
}): Promise<PgUsdcDeposit> {
  const db = getPgDb();
  return db.transaction(async (tx) => {
    const approved = input.status === "approved";
    const now = new Date();
    const [row] = await tx
      .insert(pgUsdcDeposits)
      .values({
        userId: input.userId,
        network: input.network,
        amount: input.amount,
        status: input.status,
        note: input.note,
        createdBy: input.adminOpenId,
        approvedBy: approved ? input.adminOpenId : null,
        approvedAt: approved ? now : null,
      })
      .returning();

    if (approved) {
      await creditUsdcBalanceTx(
        tx,
        input.userId,
        input.amount,
        usdcLedgerNote(input.network, input.note),
        input.adminOpenId
      );
    }
    return row;
  });
}

export async function approveUsdcDeposit(
  depositId: number,
  adminOpenId: string
): Promise<PgUsdcDeposit> {
  const db = getPgDb();
  return db.transaction(async (tx) => {
    const now = new Date();
    // Conditional update: only a row still "pending" flips to "approved". A
    // concurrent approval will match zero rows here, so the credit below runs
    // at most once per deposit.
    const [row] = await tx
      .update(pgUsdcDeposits)
      .set({ status: "approved", approvedBy: adminOpenId, approvedAt: now })
      .where(
        and(
          eq(pgUsdcDeposits.id, depositId),
          eq(pgUsdcDeposits.status, "pending")
        )
      )
      .returning();

    if (!row) {
      const [exists] = await tx
        .select()
        .from(pgUsdcDeposits)
        .where(eq(pgUsdcDeposits.id, depositId))
        .limit(1);
      throw new Error(
        exists ? "Deposit is already approved" : "Deposit not found"
      );
    }

    await creditUsdcBalanceTx(
      tx,
      row.userId,
      row.amount,
      usdcLedgerNote(row.network, row.note),
      adminOpenId
    );
    return row;
  });
}

export async function deleteUsdcDeposit(depositId: number): Promise<void> {
  const db = getPgDb();
  // Only pending deposits may be removed; an approved deposit has already
  // credited the balance, so deleting its record would desync the ledger.
  const deleted = await db
    .delete(pgUsdcDeposits)
    .where(
      and(eq(pgUsdcDeposits.id, depositId), eq(pgUsdcDeposits.status, "pending"))
    )
    .returning();
  if (!deleted.length) {
    throw new Error("Only pending deposits can be deleted");
  }
}

export async function listUsdcDeposits() {
  const db = getPgDb();
  return db
    .select({
      id: pgUsdcDeposits.id,
      userId: pgUsdcDeposits.userId,
      userName: pgUsers.name,
      userEmail: pgUsers.email,
      network: pgUsdcDeposits.network,
      amount: pgUsdcDeposits.amount,
      status: pgUsdcDeposits.status,
      note: pgUsdcDeposits.note,
      createdAt: pgUsdcDeposits.createdAt,
      approvedAt: pgUsdcDeposits.approvedAt,
    })
    .from(pgUsdcDeposits)
    .leftJoin(pgUsers, eq(pgUsdcDeposits.userId, pgUsers.id))
    .orderBy(desc(pgUsdcDeposits.createdAt));
}

// Atomically zero out a single (user, chain) balance and record the exact
// debited amount. The row is locked FOR UPDATE so a concurrent credit cannot
// leave a residual balance behind, unlike a client-supplied debit amount.
export async function clearBalance(opts: {
  userId: number;
  chainId: string;
  adminOpenId: string;
}): Promise<{ cleared: string }> {
  const db = getPgDb();
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(pgWalletBalances)
      .where(
        and(
          eq(pgWalletBalances.userId, opts.userId),
          eq(pgWalletBalances.chainId, opts.chainId)
        )
      )
      .for("update")
      .limit(1);

    if (!existing || parseFloat(existing.balance) <= 0) {
      throw new Error("Balance is already zero");
    }

    const cleared = existing.balance;
    await tx
      .update(pgWalletBalances)
      .set({ balance: "0", updatedAt: new Date() })
      .where(
        and(
          eq(pgWalletBalances.userId, opts.userId),
          eq(pgWalletBalances.chainId, opts.chainId)
        )
      );

    await tx.insert(pgBalanceTransactions).values({
      userId: opts.userId,
      chainId: opts.chainId,
      symbol: existing.symbol,
      amount: cleared,
      type: "debit",
      note: "Balance cleared by admin",
      createdBy: opts.adminOpenId,
    });

    return { cleared };
  });
}

// ── Address book (saved send recipients) ─────────────────────────────────────
export async function getAddressBook(userId: number): Promise<PgAddressBook[]> {
  const db = getPgDb();
  return db
    .select()
    .from(pgAddressBook)
    .where(eq(pgAddressBook.userId, userId))
    .orderBy(desc(pgAddressBook.createdAt));
}

export async function addAddressBookEntry(opts: {
  userId: number;
  label: string;
  chainId: string;
  address: string;
}): Promise<PgAddressBook> {
  const db = getPgDb();
  const [row] = await db
    .insert(pgAddressBook)
    .values(opts)
    .onConflictDoUpdate({
      target: [pgAddressBook.userId, pgAddressBook.chainId, pgAddressBook.address],
      set: { label: opts.label },
    })
    .returning();
  return row;
}

export async function deleteAddressBookEntry(
  id: number,
  userId: number
): Promise<void> {
  const db = getPgDb();
  await db
    .delete(pgAddressBook)
    .where(and(eq(pgAddressBook.id, id), eq(pgAddressBook.userId, userId)));
}

// ── Deposit address overrides (admin-assigned) ───────────────────────────────
export async function getDepositAddresses(
  userId: number
): Promise<PgDepositAddress[]> {
  const db = getPgDb();
  return db
    .select()
    .from(pgDepositAddresses)
    .where(eq(pgDepositAddresses.userId, userId));
}

export async function getAllDepositAddresses(): Promise<
  Array<{
    id: number;
    userId: number;
    userName: string | null;
    userEmail: string | null;
    chainId: string;
    address: string;
    updatedAt: Date;
  }>
> {
  const db = getPgDb();
  return db
    .select({
      id: pgDepositAddresses.id,
      userId: pgDepositAddresses.userId,
      userName: pgUsers.name,
      userEmail: pgUsers.email,
      chainId: pgDepositAddresses.chainId,
      address: pgDepositAddresses.address,
      updatedAt: pgDepositAddresses.updatedAt,
    })
    .from(pgDepositAddresses)
    .leftJoin(pgUsers, eq(pgDepositAddresses.userId, pgUsers.id))
    .orderBy(desc(pgDepositAddresses.updatedAt));
}

export async function setDepositAddress(opts: {
  userId: number;
  chainId: string;
  address: string;
  adminId: number;
  adminEmail: string | null;
}): Promise<PgDepositAddress> {
  const db = getPgDb();
  // The override write and its audit row must be atomic: a half-applied change
  // would leave an unaudited funds-redirection or a stale prior-value record.
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(pgDepositAddresses)
      .where(
        and(
          eq(pgDepositAddresses.userId, opts.userId),
          eq(pgDepositAddresses.chainId, opts.chainId)
        )
      );
    const [row] = await tx
      .insert(pgDepositAddresses)
      .values({
        userId: opts.userId,
        chainId: opts.chainId,
        address: opts.address,
        updatedByAdminId: opts.adminId,
      })
      .onConflictDoUpdate({
        target: [pgDepositAddresses.userId, pgDepositAddresses.chainId],
        set: {
          address: opts.address,
          updatedByAdminId: opts.adminId,
          updatedAt: new Date(),
        },
      })
      .returning();
    await tx.insert(pgDepositAddressAudit).values({
      userId: opts.userId,
      chainId: opts.chainId,
      oldAddress: existing?.address ?? null,
      newAddress: opts.address,
      action: "set",
      adminId: opts.adminId,
      adminEmail: opts.adminEmail,
    });
    return row;
  });
}

export async function deleteDepositAddress(opts: {
  userId: number;
  chainId: string;
  adminId: number;
  adminEmail: string | null;
}): Promise<void> {
  const db = getPgDb();
  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(pgDepositAddresses)
      .where(
        and(
          eq(pgDepositAddresses.userId, opts.userId),
          eq(pgDepositAddresses.chainId, opts.chainId)
        )
      );
    if (!existing) return;
    await tx
      .delete(pgDepositAddresses)
      .where(
        and(
          eq(pgDepositAddresses.userId, opts.userId),
          eq(pgDepositAddresses.chainId, opts.chainId)
        )
      );
    await tx.insert(pgDepositAddressAudit).values({
      userId: opts.userId,
      chainId: opts.chainId,
      oldAddress: existing.address,
      newAddress: null,
      action: "delete",
      adminId: opts.adminId,
      adminEmail: opts.adminEmail,
    });
  });
}

// ── Linked wallets (admin-assigned, additive, receive-only) ──────────────────
export async function getLinkedWallets(
  userId: number
): Promise<PgLinkedWallet[]> {
  const db = getPgDb();
  return db
    .select()
    .from(pgLinkedWallets)
    .where(eq(pgLinkedWallets.userId, userId))
    .orderBy(desc(pgLinkedWallets.createdAt));
}

export async function getAllLinkedWallets(): Promise<
  Array<{
    id: number;
    userId: number;
    userName: string | null;
    userEmail: string | null;
    chainId: string;
    tokenSymbol: string | null;
    address: string;
    label: string;
    description: string | null;
    createdAt: Date;
    updatedAt: Date;
  }>
> {
  const db = getPgDb();
  return db
    .select({
      id: pgLinkedWallets.id,
      userId: pgLinkedWallets.userId,
      userName: pgUsers.name,
      userEmail: pgUsers.email,
      chainId: pgLinkedWallets.chainId,
      tokenSymbol: pgLinkedWallets.tokenSymbol,
      address: pgLinkedWallets.address,
      label: pgLinkedWallets.label,
      description: pgLinkedWallets.description,
      createdAt: pgLinkedWallets.createdAt,
      updatedAt: pgLinkedWallets.updatedAt,
    })
    .from(pgLinkedWallets)
    .leftJoin(pgUsers, eq(pgLinkedWallets.userId, pgUsers.id))
    .orderBy(desc(pgLinkedWallets.createdAt));
}

export async function createLinkedWallet(opts: {
  userId: number;
  chainId: string;
  tokenSymbol: string | null;
  address: string;
  label: string;
  description: string | null;
  adminId: number;
  adminEmail: string | null;
}): Promise<PgLinkedWallet> {
  const db = getPgDb();
  // The wallet write and its audit row must be atomic: a half-applied change
  // would leave an unaudited funds-redirection surface.
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(pgLinkedWallets)
      .values({
        userId: opts.userId,
        chainId: opts.chainId,
        tokenSymbol: opts.tokenSymbol,
        address: opts.address,
        label: opts.label,
        description: opts.description,
        createdByAdminId: opts.adminId,
      })
      .returning();
    await tx.insert(pgLinkedWalletAudit).values({
      linkedWalletId: row.id,
      userId: opts.userId,
      chainId: opts.chainId,
      tokenSymbol: opts.tokenSymbol,
      address: opts.address,
      label: opts.label,
      description: opts.description,
      action: "create",
      adminId: opts.adminId,
      adminEmail: opts.adminEmail,
    });
    return row;
  });
}

export async function deleteLinkedWallet(opts: {
  id: number;
  adminId: number;
  adminEmail: string | null;
}): Promise<boolean> {
  const db = getPgDb();
  return db.transaction(async (tx) => {
    // DELETE ... RETURNING so the audited snapshot is exactly the row this
    // statement removed — concurrent deletes can't double-audit a single row.
    const [existing] = await tx
      .delete(pgLinkedWallets)
      .where(eq(pgLinkedWallets.id, opts.id))
      .returning();
    if (!existing) return false;
    await tx.insert(pgLinkedWalletAudit).values({
      linkedWalletId: existing.id,
      userId: existing.userId,
      chainId: existing.chainId,
      tokenSymbol: existing.tokenSymbol,
      address: existing.address,
      label: existing.label,
      description: existing.description,
      action: "delete",
      adminId: opts.adminId,
      adminEmail: opts.adminEmail,
    });
    return true;
  });
}

// ── Watchlist ────────────────────────────────────────────────────────────────
export async function getWatchlist(userId: number): Promise<PgWatchlist[]> {
  const db = getPgDb();
  return db
    .select()
    .from(pgWatchlist)
    .where(eq(pgWatchlist.userId, userId))
    .orderBy(desc(pgWatchlist.createdAt));
}

export async function addWatchlistItem(opts: {
  userId: number;
  coinId: string;
  symbol: string;
}): Promise<PgWatchlist | undefined> {
  const db = getPgDb();
  const [row] = await db
    .insert(pgWatchlist)
    .values(opts)
    .onConflictDoNothing({ target: [pgWatchlist.userId, pgWatchlist.coinId] })
    .returning();
  return row;
}

export async function removeWatchlistItem(
  coinId: string,
  userId: number
): Promise<void> {
  const db = getPgDb();
  await db
    .delete(pgWatchlist)
    .where(and(eq(pgWatchlist.userId, userId), eq(pgWatchlist.coinId, coinId)));
}

// ── Price alerts ─────────────────────────────────────────────────────────────
export async function getPriceAlerts(userId: number): Promise<PgPriceAlert[]> {
  const db = getPgDb();
  return db
    .select()
    .from(pgPriceAlerts)
    .where(eq(pgPriceAlerts.userId, userId))
    .orderBy(desc(pgPriceAlerts.createdAt));
}

export async function createPriceAlert(opts: {
  userId: number;
  coinId: string;
  symbol: string;
  targetPrice: string;
  direction: string;
}): Promise<PgPriceAlert> {
  const db = getPgDb();
  const [row] = await db.insert(pgPriceAlerts).values(opts).returning();
  return row;
}

export async function deletePriceAlert(
  id: number,
  userId: number
): Promise<void> {
  const db = getPgDb();
  await db
    .delete(pgPriceAlerts)
    .where(and(eq(pgPriceAlerts.id, id), eq(pgPriceAlerts.userId, userId)));
}

export async function markPriceAlertTriggered(
  id: number,
  userId: number
): Promise<void> {
  const db = getPgDb();
  await db
    .update(pgPriceAlerts)
    .set({ active: false, triggeredAt: new Date() })
    .where(and(eq(pgPriceAlerts.id, id), eq(pgPriceAlerts.userId, userId)));
}

export async function getAllBalancesWithUsers() {
  const db = getPgDb();
  return db
    .select({
      balanceId: pgWalletBalances.id,
      userId: pgWalletBalances.userId,
      chainId: pgWalletBalances.chainId,
      symbol: pgWalletBalances.symbol,
      balance: pgWalletBalances.balance,
      userName: pgUsers.name,
      userEmail: pgUsers.email,
    })
    .from(pgWalletBalances)
    .innerJoin(pgUsers, eq(pgWalletBalances.userId, pgUsers.id));
}

// ── KYC helpers ──────────────────────────────────────────────────────────────

export async function submitKyc(data: InsertPgKycSubmission): Promise<void> {
  const db = getPgDb();
  await db.insert(pgKycSubmissions).values(data);
  await db
    .update(pgUsers)
    .set({ kycStatus: "pending" })
    .where(eq(pgUsers.id, data.userId));
}

export async function getUserKyc(
  userId: number
): Promise<PgKycSubmission | undefined> {
  const db = getPgDb();
  const rows = await db
    .select()
    .from(pgKycSubmissions)
    .where(eq(pgKycSubmissions.userId, userId))
    .orderBy(desc(pgKycSubmissions.submittedAt))
    .limit(1);
  return rows[0];
}

export async function getUserKycStatus(userId: number): Promise<string> {
  const db = getPgDb();
  const rows = await db
    .select({ kycStatus: pgUsers.kycStatus })
    .from(pgUsers)
    .where(eq(pgUsers.id, userId))
    .limit(1);
  return rows.length > 0 ? rows[0].kycStatus || "none" : "none";
}

export async function getAllKycSubmissions() {
  const db = getPgDb();
  return db
    .select({
      id: pgKycSubmissions.id,
      userId: pgKycSubmissions.userId,
      fullName: pgKycSubmissions.fullName,
      dateOfBirth: pgKycSubmissions.dateOfBirth,
      country: pgKycSubmissions.country,
      address: pgKycSubmissions.address,
      phone: pgKycSubmissions.phone,
      idType: pgKycSubmissions.idType,
      idNumber: pgKycSubmissions.idNumber,
      status: pgKycSubmissions.status,
      rejectionReason: pgKycSubmissions.rejectionReason,
      submittedAt: pgKycSubmissions.submittedAt,
      reviewedAt: pgKycSubmissions.reviewedAt,
      userName: pgUsers.name,
      userEmail: pgUsers.email,
    })
    .from(pgKycSubmissions)
    .innerJoin(pgUsers, eq(pgKycSubmissions.userId, pgUsers.id))
    .orderBy(desc(pgKycSubmissions.submittedAt));
}

/**
 * Approves a KYC submission and flips the user's kycStatus to "approved".
 * Returns the affected submission's userId so callers can fire notifications.
 */
export async function approveKyc(
  submissionId: number,
  reviewerOpenId: string
): Promise<{ userId: number }> {
  const db = getPgDb();
  const submission = await db
    .select()
    .from(pgKycSubmissions)
    .where(eq(pgKycSubmissions.id, submissionId))
    .limit(1);
  if (!submission.length) throw new Error("Submission not found");

  await db
    .update(pgKycSubmissions)
    .set({ status: "approved", reviewedAt: new Date(), reviewedBy: reviewerOpenId })
    .where(eq(pgKycSubmissions.id, submissionId));

  await db
    .update(pgUsers)
    .set({ kycStatus: "approved" })
    .where(eq(pgUsers.id, submission[0].userId));

  return { userId: submission[0].userId };
}

/**
 * Rejects a KYC submission and flips the user's kycStatus to "rejected".
 * Returns the affected submission's userId so callers can fire notifications.
 */
export async function rejectKyc(
  submissionId: number,
  reviewerOpenId: string,
  reason: string
): Promise<{ userId: number }> {
  const db = getPgDb();
  const submission = await db
    .select()
    .from(pgKycSubmissions)
    .where(eq(pgKycSubmissions.id, submissionId))
    .limit(1);
  if (!submission.length) throw new Error("Submission not found");

  await db
    .update(pgKycSubmissions)
    .set({
      status: "rejected",
      rejectionReason: reason,
      reviewedAt: new Date(),
      reviewedBy: reviewerOpenId,
    })
    .where(eq(pgKycSubmissions.id, submissionId));

  await db
    .update(pgUsers)
    .set({ kycStatus: "rejected" })
    .where(eq(pgUsers.id, submission[0].userId));

  return { userId: submission[0].userId };
}

// ── Trading helpers ──────────────────────────────────────────────────────────

export async function executeTrade(data: InsertPgTrade): Promise<void> {
  const db = getPgDb();
  await db.insert(pgTrades).values(data);
}

/**
 * Executes a trade atomically inside a single transaction with row-level locking
 * (SELECT … FOR UPDATE). All writes (debit, credit, two balance-transaction
 * records, and the trade record) commit together or roll back together.
 */
export async function executeTradeAtomic(params: {
  userId: number;
  openId: string;
  side: "buy" | "sell";
  baseCoin: string;
  quoteCoin: string;
  amount: string;
  price: string;
  total: string;
}): Promise<void> {
  const db = getPgDb();
  const { userId, openId, side, baseCoin, quoteCoin, amount, price, total } = params;

  await db.transaction(async (tx) => {
    const baseChainId = baseCoin.toLowerCase();
    const quoteChainId = quoteCoin.toLowerCase();

    if (side === "buy") {
      // Lock quote-coin row and verify sufficient funds.
      const quoteRows = await tx
        .select()
        .from(pgWalletBalances)
        .where(
          and(
            eq(pgWalletBalances.userId, userId),
            eq(pgWalletBalances.chainId, quoteChainId)
          )
        )
        .for("update");
      if (!quoteRows.length) throw new Error(`No ${quoteCoin} balance record found`);
      const quoteBal = parseFloat(quoteRows[0].balance);
      const debitAmt = parseFloat(total);
      if (debitAmt > quoteBal) throw new Error(`Insufficient ${quoteCoin} balance`);
      const newQuoteBal = (quoteBal - debitAmt).toFixed(10);

      await tx
        .update(pgWalletBalances)
        .set({ balance: newQuoteBal, updatedAt: new Date() })
        .where(
          and(
            eq(pgWalletBalances.userId, userId),
            eq(pgWalletBalances.chainId, quoteChainId)
          )
        );
      await tx.insert(pgBalanceTransactions).values({
        userId, chainId: quoteChainId, symbol: quoteCoin,
        amount: total, type: "debit",
        note: `Buy ${amount} ${baseCoin}`, createdBy: openId,
      });

      // Lock base-coin row (may not exist yet).
      const baseRows = await tx
        .select()
        .from(pgWalletBalances)
        .where(
          and(
            eq(pgWalletBalances.userId, userId),
            eq(pgWalletBalances.chainId, baseChainId)
          )
        )
        .for("update");
      if (baseRows.length > 0) {
        const newBaseBal = (parseFloat(baseRows[0].balance) + parseFloat(amount)).toFixed(10);
        await tx
          .update(pgWalletBalances)
          .set({ balance: newBaseBal, updatedAt: new Date() })
          .where(
            and(
              eq(pgWalletBalances.userId, userId),
              eq(pgWalletBalances.chainId, baseChainId)
            )
          );
      } else {
        await tx.insert(pgWalletBalances).values({
          userId, chainId: baseChainId, symbol: baseCoin, balance: amount,
        });
      }
      await tx.insert(pgBalanceTransactions).values({
        userId, chainId: baseChainId, symbol: baseCoin,
        amount, type: "credit",
        note: `Bought ${amount} ${baseCoin} @ ${price}`, createdBy: openId,
      });
    } else {
      // Lock base-coin row and verify sufficient funds.
      const baseRows = await tx
        .select()
        .from(pgWalletBalances)
        .where(
          and(
            eq(pgWalletBalances.userId, userId),
            eq(pgWalletBalances.chainId, baseChainId)
          )
        )
        .for("update");
      if (!baseRows.length) throw new Error(`No ${baseCoin} balance record found`);
      const baseBal = parseFloat(baseRows[0].balance);
      const debitAmt = parseFloat(amount);
      if (debitAmt > baseBal) throw new Error(`Insufficient ${baseCoin} balance`);
      const newBaseBal = (baseBal - debitAmt).toFixed(10);

      await tx
        .update(pgWalletBalances)
        .set({ balance: newBaseBal, updatedAt: new Date() })
        .where(
          and(
            eq(pgWalletBalances.userId, userId),
            eq(pgWalletBalances.chainId, baseChainId)
          )
        );
      await tx.insert(pgBalanceTransactions).values({
        userId, chainId: baseChainId, symbol: baseCoin,
        amount, type: "debit",
        note: `Sell ${amount} ${baseCoin}`, createdBy: openId,
      });

      // Lock quote-coin row (may not exist yet).
      const quoteRows = await tx
        .select()
        .from(pgWalletBalances)
        .where(
          and(
            eq(pgWalletBalances.userId, userId),
            eq(pgWalletBalances.chainId, quoteChainId)
          )
        )
        .for("update");
      if (quoteRows.length > 0) {
        const newQuoteBal = (parseFloat(quoteRows[0].balance) + parseFloat(total)).toFixed(10);
        await tx
          .update(pgWalletBalances)
          .set({ balance: newQuoteBal, updatedAt: new Date() })
          .where(
            and(
              eq(pgWalletBalances.userId, userId),
              eq(pgWalletBalances.chainId, quoteChainId)
            )
          );
      } else {
        await tx.insert(pgWalletBalances).values({
          userId, chainId: quoteChainId, symbol: quoteCoin, balance: total,
        });
      }
      await tx.insert(pgBalanceTransactions).values({
        userId, chainId: quoteChainId, symbol: quoteCoin,
        amount: total, type: "credit",
        note: `Sold ${amount} ${baseCoin} @ ${price}`, createdBy: openId,
      });
    }

    // Record the trade inside the same transaction for full atomicity.
    await tx
      .insert(pgTrades)
      .values({ userId, side, baseCoin, quoteCoin, amount, price, total });
  });
}

export async function getUserTrades(userId: number): Promise<PgTrade[]> {
  const db = getPgDb();
  return db
    .select()
    .from(pgTrades)
    .where(eq(pgTrades.userId, userId))
    .orderBy(desc(pgTrades.createdAt));
}

// ── Notification helpers ─────────────────────────────────────────────────────

export async function createNotification(data: {
  userId: number;
  title: string;
  message: string;
  type?: string;
  link?: string | null;
}): Promise<void> {
  const db = getPgDb();
  await db.insert(pgNotifications).values({
    userId: data.userId,
    title: data.title,
    message: data.message,
    type: data.type || "info",
    link: data.link || null,
  });
}

export async function createBroadcastNotification(data: {
  title: string;
  message: string;
  type?: string;
  link?: string | null;
}): Promise<void> {
  const db = getPgDb();
  // userId = 0 means broadcast to all users.
  await db.insert(pgNotifications).values({
    userId: 0,
    title: data.title,
    message: data.message,
    type: data.type || "info",
    link: data.link || null,
  });
}

export async function getUserNotifications(userId: number, limit = 50) {
  const db = getPgDb();
  // Notifications targeted to this user OR broadcast (userId = 0).
  const rows = await db
    .select()
    .from(pgNotifications)
    .where(
      sql`${pgNotifications.userId} = ${userId} OR ${pgNotifications.userId} = 0`
    )
    .orderBy(desc(pgNotifications.createdAt))
    .limit(limit);

  // Broadcast rows (userId = 0) carry per-user read state in notification_reads.
  const broadcastIds = rows.filter((n) => n.userId === 0).map((n) => n.id);

  const readBroadcastIds = new Set<number>();
  if (broadcastIds.length > 0) {
    const reads = await db
      .select({ notificationId: pgNotificationReads.notificationId })
      .from(pgNotificationReads)
      .where(
        and(
          eq(pgNotificationReads.userId, userId),
          sql`${pgNotificationReads.notificationId} IN (${sql.join(
            broadcastIds.map((id) => sql`${id}`),
            sql`, `
          )})`
        )
      );
    reads.forEach((r) => readBroadcastIds.add(r.notificationId));
  }

  return rows.map((n) =>
    n.userId === 0 ? { ...n, isRead: readBroadcastIds.has(n.id) } : n
  );
}

export async function getUnreadNotificationCount(userId: number): Promise<number> {
  const db = getPgDb();

  const personalResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(pgNotifications)
    .where(
      and(eq(pgNotifications.userId, userId), eq(pgNotifications.isRead, false))
    );
  const personalCount = Number(personalResult[0]?.count || 0);

  const broadcastResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(pgNotifications)
    .where(
      and(
        eq(pgNotifications.userId, 0),
        sql`${pgNotifications.id} NOT IN (
          SELECT ${pgNotificationReads.notificationId}
          FROM ${pgNotificationReads}
          WHERE ${pgNotificationReads.userId} = ${userId}
        )`
      )
    );
  const broadcastCount = Number(broadcastResult[0]?.count || 0);

  return personalCount + broadcastCount;
}

export async function markNotificationRead(
  notificationId: number,
  userId: number
): Promise<void> {
  const db = getPgDb();

  const [notif] = await db
    .select({ id: pgNotifications.id, notifUserId: pgNotifications.userId })
    .from(pgNotifications)
    .where(eq(pgNotifications.id, notificationId))
    .limit(1);

  if (!notif) return;

  if (notif.notifUserId === 0) {
    // Broadcast: record a per-user read receipt instead of mutating the shared row.
    await db
      .insert(pgNotificationReads)
      .values({ userId, notificationId })
      .onConflictDoNothing();
  } else if (notif.notifUserId === userId) {
    // Personal notification: update the row directly.
    await db
      .update(pgNotifications)
      .set({ isRead: true })
      .where(eq(pgNotifications.id, notificationId));
  }
}

export async function markAllNotificationsRead(userId: number): Promise<void> {
  const db = getPgDb();

  await db
    .update(pgNotifications)
    .set({ isRead: true })
    .where(
      and(eq(pgNotifications.userId, userId), eq(pgNotifications.isRead, false))
    );

  const unreadBroadcasts = await db
    .select({ id: pgNotifications.id })
    .from(pgNotifications)
    .where(
      and(
        eq(pgNotifications.userId, 0),
        sql`${pgNotifications.id} NOT IN (
          SELECT ${pgNotificationReads.notificationId}
          FROM ${pgNotificationReads}
          WHERE ${pgNotificationReads.userId} = ${userId}
        )`
      )
    );

  if (unreadBroadcasts.length > 0) {
    await db
      .insert(pgNotificationReads)
      .values(unreadBroadcasts.map((n) => ({ userId, notificationId: n.id })))
      .onConflictDoNothing();
  }
}

export async function getAllNotificationsAdmin(limit = 100): Promise<PgNotification[]> {
  const db = getPgDb();
  return db
    .select()
    .from(pgNotifications)
    .orderBy(desc(pgNotifications.createdAt))
    .limit(limit);
}

// ── Device token helpers ─────────────────────────────────────────────────────

export async function registerDeviceToken(
  userId: number,
  token: string,
  platform: "android" | "ios" | "web"
): Promise<void> {
  const db = getPgDb();

  const existing = await db
    .select()
    .from(pgDeviceTokens)
    .where(
      and(eq(pgDeviceTokens.userId, userId), eq(pgDeviceTokens.token, token))
    )
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(pgDeviceTokens)
      .set({ active: true, platform, updatedAt: new Date() })
      .where(eq(pgDeviceTokens.id, existing[0].id));
  } else {
    await db
      .insert(pgDeviceTokens)
      .values({ userId, token, platform, active: true });
  }
}

export async function deactivateDeviceToken(
  userId: number,
  token: string
): Promise<void> {
  const db = getPgDb();
  await db
    .update(pgDeviceTokens)
    .set({ active: false, updatedAt: new Date() })
    .where(
      and(eq(pgDeviceTokens.userId, userId), eq(pgDeviceTokens.token, token))
    );
}

export async function getActiveTokensForUser(
  userId: number
): Promise<PgDeviceToken[]> {
  const db = getPgDb();
  return db
    .select()
    .from(pgDeviceTokens)
    .where(
      and(eq(pgDeviceTokens.userId, userId), eq(pgDeviceTokens.active, true))
    );
}

export async function getAllActiveTokens(): Promise<PgDeviceToken[]> {
  const db = getPgDb();
  return db
    .select()
    .from(pgDeviceTokens)
    .where(eq(pgDeviceTokens.active, true));
}
