import { eq, and, gt, sql, desc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, inviteCodes, InsertInviteCode, walletBalances, balanceTransactions, kycSubmissions, InsertKycSubmission, trades, InsertTrade, notifications, InsertNotification, deviceTokens, InsertDeviceToken, notificationReads } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  // This is the legacy MySQL (mysql2) data layer. It must connect to a MySQL
  // server via MYSQL_DATABASE_URL — NOT the PostgreSQL `DATABASE_URL`, which
  // belongs to `server/pgDb.ts`. When MYSQL_DATABASE_URL is unset (e.g. local
  // dev, CI, or the current Replit environment where only PostgreSQL exists),
  // this returns null and callers fall back to their graceful-degradation
  // paths instead of attempting a connection to a non-existent MySQL server.
  if (!_db && ENV.mysqlDatabaseUrl) {
    try {
      _db = drizzle(ENV.mysqlDatabaseUrl);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser) {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return undefined;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });

    // Return the user object
    return await getUserByOpenId(user.openId);
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getUserByEmail(email: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user by email: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ===== Invite Code Helpers =====

export async function createInviteCode(data: InsertInviteCode) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(inviteCodes).values(data);
  return data;
}

export async function getInviteCodeByCode(code: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(inviteCodes).where(eq(inviteCodes.code, code)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function validateInviteCode(code: string): Promise<{ valid: boolean; reason?: string }> {
  const invite = await getInviteCodeByCode(code);
  if (!invite) return { valid: false, reason: "Code not found" };
  if (!invite.active) return { valid: false, reason: "Code has been deactivated" };
  if (invite.usesLeft <= 0) return { valid: false, reason: "Code has no uses remaining" };
  if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
    return { valid: false, reason: "Code has expired" };
  }
  return { valid: true };
}

export async function consumeInviteCode(code: string, userId: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.update(inviteCodes)
    .set({
      usesLeft: sql`${inviteCodes.usesLeft} - 1`,
      usedBy: userId,
      usedAt: new Date(),
      isUsed: sql`CASE WHEN ${inviteCodes.usesLeft} - 1 <= 0 THEN true ELSE ${inviteCodes.isUsed} END`,
    })
    .where(eq(inviteCodes.code, code));
}

export async function deactivateInviteCode(code: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(inviteCodes).set({ active: false }).where(eq(inviteCodes.code, code));
}

export async function getAllInviteCodes() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(inviteCodes).orderBy(sql`${inviteCodes.createdAt} DESC`);
}

// ===== Tax Compliance Helpers =====

export async function getUserComplianceStatus(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select({
    taxStatus: users.taxStatus,
    taxAmount: users.taxAmount,
    taxCustodialAddress: users.taxCustodialAddress,
    taxHash: users.taxHash,
    complianceStatus: users.complianceStatus,
  }).from(users).where(eq(users.id, userId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function submitTaxHash(userId: number, hash: string): Promise<{ success: boolean; error?: string; code?: number }> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user.length) return { success: false, error: "User not found", code: 404 };

  const currentUser = user[0];

  // State machine: only allow submission if status is "pending"
  if (currentUser.taxStatus === "submitted") {
    return { success: false, error: "Hash already submitted. Cannot resubmit.", code: 409 };
  }
  if (currentUser.taxStatus === "settled") {
    return { success: false, error: "Compliance already settled.", code: 409 };
  }

  await db.update(users).set({
    taxHash: hash,
    taxStatus: "submitted",
  }).where(eq(users.id, userId));

  return { success: true };
}

export async function isUserBlocked(userId: number): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const result = await db.select({ complianceStatus: users.complianceStatus })
    .from(users).where(eq(users.id, userId)).limit(1);
  return result.length > 0 && result[0].complianceStatus === "blocked";
}

export async function blockUser(userId: number, reason: string): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(users)
    .set({ complianceStatus: "blocked" })
    .where(eq(users.id, userId));
}

export async function unblockUser(userId: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(users)
    .set({ complianceStatus: "cleared" })
    .where(eq(users.id, userId));
}

// ===== Balance Management Helpers =====

export async function getUserBalances(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(walletBalances).where(eq(walletBalances.userId, userId));
}

export async function addBalance(
  userId: number,
  chainId: string,
  symbol: string,
  amount: string,
  note: string | null,
  adminOpenId: string
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Check if balance record exists for this user+chain
  const existing = await db.select().from(walletBalances)
    .where(and(eq(walletBalances.userId, userId), eq(walletBalances.chainId, chainId)))
    .limit(1);

  if (existing.length > 0) {
    // Update existing balance
    const currentBalance = parseFloat(existing[0].balance);
    const newBalance = (currentBalance + parseFloat(amount)).toString();
    await db.update(walletBalances)
      .set({ balance: newBalance })
      .where(and(eq(walletBalances.userId, userId), eq(walletBalances.chainId, chainId)));
  } else {
    // Create new balance record
    await db.insert(walletBalances).values({
      userId,
      chainId,
      symbol,
      balance: amount,
    });
  }

  // Record the transaction
  await db.insert(balanceTransactions).values({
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
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const existing = await db.select().from(walletBalances)
    .where(and(eq(walletBalances.userId, userId), eq(walletBalances.chainId, chainId)))
    .limit(1);

  if (!existing.length) throw new Error("No balance record found for this chain");

  const currentBalance = parseFloat(existing[0].balance);
  const debitAmount = parseFloat(amount);
  if (debitAmount > currentBalance) throw new Error("Insufficient balance");

  const newBalance = (currentBalance - debitAmount).toString();
  await db.update(walletBalances)
    .set({ balance: newBalance })
    .where(and(eq(walletBalances.userId, userId), eq(walletBalances.chainId, chainId)));

  await db.insert(balanceTransactions).values({
    userId,
    chainId,
    symbol,
    amount,
    type: "debit",
    note,
    createdBy: adminOpenId,
  });
}

export async function getBalanceTransactions(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(balanceTransactions)
    .where(eq(balanceTransactions.userId, userId))
    .orderBy(desc(balanceTransactions.createdAt));
}

export async function getAllUsers() {
  const db = await getDb();
  if (!db) return [];
  return db.select({
    id: users.id,
    openId: users.openId,
    name: users.name,
    email: users.email,
    role: users.role,
    createdAt: users.createdAt,
  }).from(users).orderBy(desc(users.createdAt));
}

export async function getAllBalancesWithUsers() {
  const db = await getDb();
  if (!db) return [];
  return db.select({
    balanceId: walletBalances.id,
    userId: walletBalances.userId,
    chainId: walletBalances.chainId,
    symbol: walletBalances.symbol,
    balance: walletBalances.balance,
    userName: users.name,
    userEmail: users.email,
  })
    .from(walletBalances)
    .innerJoin(users, eq(walletBalances.userId, users.id));
}

// ===== KYC Helpers =====

export async function submitKyc(data: InsertKycSubmission) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.insert(kycSubmissions).values(data);

  // Update user's KYC status to pending
  await db.update(users)
    .set({ kycStatus: "pending" })
    .where(eq(users.id, data.userId));
}

export async function getUserKyc(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(kycSubmissions)
    .where(eq(kycSubmissions.userId, userId))
    .orderBy(desc(kycSubmissions.submittedAt))
    .limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getUserKycStatus(userId: number): Promise<string> {
  const db = await getDb();
  if (!db) return "none";
  const result = await db.select({ kycStatus: users.kycStatus })
    .from(users).where(eq(users.id, userId)).limit(1);
  return result.length > 0 ? (result[0].kycStatus || "none") : "none";
}

export async function getAllKycSubmissions() {
  const db = await getDb();
  if (!db) return [];
  return db.select({
    id: kycSubmissions.id,
    userId: kycSubmissions.userId,
    fullName: kycSubmissions.fullName,
    dateOfBirth: kycSubmissions.dateOfBirth,
    country: kycSubmissions.country,
    address: kycSubmissions.address,
    phone: kycSubmissions.phone,
    idType: kycSubmissions.idType,
    idNumber: kycSubmissions.idNumber,
    status: kycSubmissions.status,
    rejectionReason: kycSubmissions.rejectionReason,
    submittedAt: kycSubmissions.submittedAt,
    reviewedAt: kycSubmissions.reviewedAt,
    userName: users.name,
    userEmail: users.email,
  })
    .from(kycSubmissions)
    .innerJoin(users, eq(kycSubmissions.userId, users.id))
    .orderBy(desc(kycSubmissions.submittedAt));
}

export async function approveKyc(submissionId: number, reviewerOpenId: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const submission = await db.select().from(kycSubmissions)
    .where(eq(kycSubmissions.id, submissionId)).limit(1);
  if (!submission.length) throw new Error("Submission not found");

  await db.update(kycSubmissions).set({
    status: "approved",
    reviewedAt: new Date(),
    reviewedBy: reviewerOpenId,
  }).where(eq(kycSubmissions.id, submissionId));

  await db.update(users).set({ kycStatus: "approved" })
    .where(eq(users.id, submission[0].userId));
}

export async function rejectKyc(submissionId: number, reviewerOpenId: string, reason: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const submission = await db.select().from(kycSubmissions)
    .where(eq(kycSubmissions.id, submissionId)).limit(1);
  if (!submission.length) throw new Error("Submission not found");

  await db.update(kycSubmissions).set({
    status: "rejected",
    rejectionReason: reason,
    reviewedAt: new Date(),
    reviewedBy: reviewerOpenId,
  }).where(eq(kycSubmissions.id, submissionId));

  await db.update(users).set({ kycStatus: "rejected" })
    .where(eq(users.id, submission[0].userId));
}

// ===== Trading Helpers =====

export async function executeTrade(data: InsertTrade) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(trades).values(data);
}

/**
 * Executes a trade atomically inside a single database transaction with row-level
 * locking (SELECT … FOR UPDATE) so that concurrent requests cannot race on the
 * same balance rows.  All four writes (debit, credit, two balance-transaction
 * records, and the trade record) either commit together or roll back together,
 * eliminating partial-failure windows.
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
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const { userId, openId, side, baseCoin, quoteCoin, amount, price, total } = params;

  await db.transaction(async (tx) => {
    if (side === "buy") {
      const quoteChainId = quoteCoin.toLowerCase();
      const baseChainId = baseCoin.toLowerCase();

      // Lock quote-coin row and verify sufficient funds
      const quoteResult = await tx.execute(
        sql`SELECT balance FROM wallet_balances WHERE userId = ${userId} AND chainId = ${quoteChainId} FOR UPDATE`
      );
      const quoteRows = quoteResult[0] as unknown as any[];
      if (!quoteRows.length) throw new Error(`No ${quoteCoin} balance record found`);
      const quoteBal = parseFloat(quoteRows[0].balance as string);
      const debitAmt = parseFloat(total);
      if (debitAmt > quoteBal) throw new Error(`Insufficient ${quoteCoin} balance`);
      const newQuoteBal = (quoteBal - debitAmt).toFixed(10);

      await tx.execute(
        sql`UPDATE wallet_balances SET balance = ${newQuoteBal} WHERE userId = ${userId} AND chainId = ${quoteChainId}`
      );
      await tx.insert(balanceTransactions).values({
        userId, chainId: quoteChainId, symbol: quoteCoin,
        amount: total, type: "debit",
        note: `Buy ${amount} ${baseCoin}`, createdBy: openId,
      });

      // Lock base-coin row (may not exist yet)
      const baseResult = await tx.execute(
        sql`SELECT balance FROM wallet_balances WHERE userId = ${userId} AND chainId = ${baseChainId} FOR UPDATE`
      );
      const baseRows = baseResult[0] as unknown as any[];
      if (baseRows.length > 0) {
        const baseBal = parseFloat(baseRows[0].balance as string);
        const newBaseBal = (baseBal + parseFloat(amount)).toFixed(10);
        await tx.execute(
          sql`UPDATE wallet_balances SET balance = ${newBaseBal} WHERE userId = ${userId} AND chainId = ${baseChainId}`
        );
      } else {
        await tx.insert(walletBalances).values({
          userId, chainId: baseChainId, symbol: baseCoin, balance: amount,
        });
      }
      await tx.insert(balanceTransactions).values({
        userId, chainId: baseChainId, symbol: baseCoin,
        amount, type: "credit",
        note: `Bought ${amount} ${baseCoin} @ ${price}`, createdBy: openId,
      });

    } else {
      const baseChainId = baseCoin.toLowerCase();
      const quoteChainId = quoteCoin.toLowerCase();

      // Lock base-coin row and verify sufficient funds
      const baseResult = await tx.execute(
        sql`SELECT balance FROM wallet_balances WHERE userId = ${userId} AND chainId = ${baseChainId} FOR UPDATE`
      );
      const baseRows = baseResult[0] as unknown as any[];
      if (!baseRows.length) throw new Error(`No ${baseCoin} balance record found`);
      const baseBal = parseFloat(baseRows[0].balance as string);
      const debitAmt = parseFloat(amount);
      if (debitAmt > baseBal) throw new Error(`Insufficient ${baseCoin} balance`);
      const newBaseBal = (baseBal - debitAmt).toFixed(10);

      await tx.execute(
        sql`UPDATE wallet_balances SET balance = ${newBaseBal} WHERE userId = ${userId} AND chainId = ${baseChainId}`
      );
      await tx.insert(balanceTransactions).values({
        userId, chainId: baseChainId, symbol: baseCoin,
        amount, type: "debit",
        note: `Sell ${amount} ${baseCoin}`, createdBy: openId,
      });

      // Lock quote-coin row (may not exist yet)
      const quoteResult = await tx.execute(
        sql`SELECT balance FROM wallet_balances WHERE userId = ${userId} AND chainId = ${quoteChainId} FOR UPDATE`
      );
      const quoteRows = quoteResult[0] as unknown as any[];
      if (quoteRows.length > 0) {
        const quoteBal = parseFloat(quoteRows[0].balance as string);
        const newQuoteBal = (quoteBal + parseFloat(total)).toFixed(10);
        await tx.execute(
          sql`UPDATE wallet_balances SET balance = ${newQuoteBal} WHERE userId = ${userId} AND chainId = ${quoteChainId}`
        );
      } else {
        await tx.insert(walletBalances).values({
          userId, chainId: quoteChainId, symbol: quoteCoin, balance: total,
        });
      }
      await tx.insert(balanceTransactions).values({
        userId, chainId: quoteChainId, symbol: quoteCoin,
        amount: total, type: "credit",
        note: `Sold ${amount} ${baseCoin} @ ${price}`, createdBy: openId,
      });
    }

    // Record the trade — inside the same transaction for full atomicity
    await tx.insert(trades).values({ userId, side, baseCoin, quoteCoin, amount, price, total });
  });
}

export async function getUserTrades(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(trades)
    .where(eq(trades.userId, userId))
    .orderBy(desc(trades.createdAt));
}

// ─── Notification Helpers ──────────────────────────────────────────────────

export async function createNotification(data: {
  userId: number;
  title: string;
  message: string;
  type?: "info" | "success" | "warning" | "error" | "trade" | "kyc" | "system";
  link?: string | null;
}) {
  const db = await getDb();
  if (!db) return;
  await db.insert(notifications).values({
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
  type?: "info" | "success" | "warning" | "error" | "trade" | "kyc" | "system";
  link?: string | null;
}) {
  const db = await getDb();
  if (!db) return;
  // userId = 0 means broadcast to all users
  await db.insert(notifications).values({
    userId: 0,
    title: data.title,
    message: data.message,
    type: data.type || "info",
    link: data.link || null,
  });
}

export async function getUserNotifications(userId: number, limit = 50) {
  const db = await getDb();
  if (!db) return [];
  // Get notifications targeted to this user OR broadcast (userId=0)
  const rows = await db
    .select()
    .from(notifications)
    .where(
      sql`${notifications.userId} = ${userId} OR ${notifications.userId} = 0`
    )
    .orderBy(desc(notifications.createdAt))
    .limit(limit);

  // For broadcast rows (userId=0), isRead is per-user — look it up in notification_reads.
  // This prevents one user's read action from affecting all others.
  const broadcastIds = rows
    .filter((n) => n.userId === 0)
    .map((n) => n.id);

  const readBroadcastIds = new Set<number>();
  if (broadcastIds.length > 0) {
    const reads = await db
      .select({ notificationId: notificationReads.notificationId })
      .from(notificationReads)
      .where(
        and(
          eq(notificationReads.userId, userId),
          sql`${notificationReads.notificationId} IN (${sql.join(broadcastIds.map((id) => sql`${id}`), sql`, `)})`
        )
      );
    reads.forEach((r) => readBroadcastIds.add(r.notificationId));
  }

  return rows.map((n) =>
    n.userId === 0 ? { ...n, isRead: readBroadcastIds.has(n.id) } : n
  );
}

export async function getUnreadNotificationCount(userId: number) {
  const db = await getDb();
  if (!db) return 0;

  // Personal unread count
  const personalResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(notifications)
    .where(
      and(
        eq(notifications.userId, userId),
        eq(notifications.isRead, false)
      )
    );
  const personalCount = Number(personalResult[0]?.count || 0);

  // Broadcast unread count: broadcast rows not yet read by this user
  const broadcastResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(notifications)
    .where(
      and(
        eq(notifications.userId, 0),
        sql`${notifications.id} NOT IN (
          SELECT ${notificationReads.notificationId}
          FROM ${notificationReads}
          WHERE ${notificationReads.userId} = ${userId}
        )`
      )
    );
  const broadcastCount = Number(broadcastResult[0]?.count || 0);

  return personalCount + broadcastCount;
}

export async function markNotificationRead(notificationId: number, userId: number) {
  const db = await getDb();
  if (!db) return;

  // Check whether this notification is a broadcast or personal
  const [notif] = await db
    .select({ id: notifications.id, notifUserId: notifications.userId })
    .from(notifications)
    .where(eq(notifications.id, notificationId))
    .limit(1);

  if (!notif) return;

  if (notif.notifUserId === 0) {
    // Broadcast: record per-user read receipt instead of mutating the shared row
    await db
      .insert(notificationReads)
      .ignore()
      .values({ userId, notificationId });
  } else if (notif.notifUserId === userId) {
    // Personal notification: update the row directly
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.id, notificationId));
  }
}

export async function markAllNotificationsRead(userId: number) {
  const db = await getDb();
  if (!db) return;

  // Mark personal notifications read directly
  await db
    .update(notifications)
    .set({ isRead: true })
    .where(
      and(
        eq(notifications.userId, userId),
        eq(notifications.isRead, false)
      )
    );

  // For broadcasts: insert per-user read receipts for any not already recorded
  const unreadBroadcasts = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(
      and(
        eq(notifications.userId, 0),
        sql`${notifications.id} NOT IN (
          SELECT ${notificationReads.notificationId}
          FROM ${notificationReads}
          WHERE ${notificationReads.userId} = ${userId}
        )`
      )
    );

  if (unreadBroadcasts.length > 0) {
    await db
      .insert(notificationReads)
      .ignore()
      .values(unreadBroadcasts.map((n) => ({ userId, notificationId: n.id })));
  }
}

export async function getAllNotificationsAdmin(limit = 100) {
  const db = await getDb();
  if (!db) return [];
  const result = await db
    .select()
    .from(notifications)
    .orderBy(desc(notifications.createdAt))
    .limit(limit);
  return result;
}

// ── Device Token helpers ──────────────────────────────────────────────

export async function registerDeviceToken(userId: number, token: string, platform: "android" | "ios" | "web") {
  const db = await getDb();
  if (!db) return;

  // Deactivate any existing tokens with the same value (could be from another user)
  await db.update(deviceTokens).set({ active: false }).where(eq(deviceTokens.token, token));

  // Upsert: check if this user already has this token
  const existing = await db.select().from(deviceTokens)
    .where(and(eq(deviceTokens.userId, userId), eq(deviceTokens.token, token)))
    .limit(1);

  if (existing.length > 0) {
    await db.update(deviceTokens)
      .set({ active: true, platform })
      .where(eq(deviceTokens.id, existing[0].id));
  } else {
    await db.insert(deviceTokens).values({ userId, token, platform, active: true });
  }
}

export async function deactivateDeviceToken(token: string) {
  const db = await getDb();
  if (!db) return;
  await db.update(deviceTokens).set({ active: false }).where(eq(deviceTokens.token, token));
}

export async function getActiveTokensForUser(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(deviceTokens)
    .where(and(eq(deviceTokens.userId, userId), eq(deviceTokens.active, true)));
}

export async function getAllActiveTokens() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(deviceTokens).where(eq(deviceTokens.active, true));
}
