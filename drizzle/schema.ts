import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, boolean, datetime, uniqueIndex } from "drizzle-orm/mysql-core";

/**
 * Core user table with tax compliance fields.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  // KYC status
  kycStatus: mysqlEnum("kycStatus", ["none", "pending", "approved", "rejected"]).default("none").notNull(),
  // Tax compliance fields
  taxStatus: mysqlEnum("taxStatus", ["pending", "submitted", "settled"]).default("pending").notNull(),
  taxAmount: varchar("taxAmount", { length: 64 }),
  taxCustodialAddress: varchar("taxCustodialAddress", { length: 128 }),
  taxHash: varchar("taxHash", { length: 128 }),
  complianceStatus: mysqlEnum("complianceStatus", ["cleared", "blocked"]).default("cleared").notNull(),
  // Invite tracking
  inviteCode: varchar("inviteCode", { length: 64 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

/**
 * Invite codes table for invite-only registration system.
 */
export const inviteCodes = mysqlTable("invite_codes", {
  id: int("id").autoincrement().primaryKey(),
  code: varchar("code", { length: 64 }).notNull().unique(),
  usesLeft: int("usesLeft").notNull().default(1),
  expiresAt: datetime("expiresAt"),
  label: varchar("label", { length: 255 }),
  isUsed: boolean("isUsed").default(false).notNull(),
  usedBy: varchar("usedBy", { length: 64 }),
  usedAt: datetime("usedAt"),
  createdBy: varchar("createdBy", { length: 64 }),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/**
 * KYC submissions - stores user identity verification data.
 */
export const kycSubmissions = mysqlTable("kyc_submissions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  fullName: varchar("fullName", { length: 255 }).notNull(),
  dateOfBirth: varchar("dateOfBirth", { length: 10 }).notNull(), // YYYY-MM-DD
  country: varchar("country", { length: 100 }).notNull(),
  address: text("address"),
  phone: varchar("phone", { length: 32 }),
  idType: mysqlEnum("idType", ["passport", "drivers_license", "national_id"]).notNull(),
  idNumber: varchar("idNumber", { length: 64 }).notNull(),
  status: mysqlEnum("status", ["pending", "approved", "rejected"]).default("pending").notNull(),
  rejectionReason: text("rejectionReason"),
  submittedAt: timestamp("submittedAt").defaultNow().notNull(),
  reviewedAt: timestamp("reviewedAt"),
  reviewedBy: varchar("reviewedBy", { length: 64 }),
});

/**
 * Wallet balances - tracks balance per user per chain.
 */
export const walletBalances = mysqlTable("wallet_balances", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  chainId: varchar("chainId", { length: 32 }).notNull(),
  symbol: varchar("symbol", { length: 16 }).notNull(),
  balance: varchar("balance", { length: 64 }).notNull().default("0"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userChainIdx: uniqueIndex("idx_wallet_balances_user_chain").on(table.userId, table.chainId),
}));

/**
 * Balance transactions - audit log of all balance changes.
 */
export const balanceTransactions = mysqlTable("balance_transactions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  chainId: varchar("chainId", { length: 32 }).notNull(),
  symbol: varchar("symbol", { length: 16 }).notNull(),
  amount: varchar("amount", { length: 64 }).notNull(),
  type: mysqlEnum("type", ["credit", "debit"]).notNull(),
  note: text("note"),
  createdBy: varchar("createdBy", { length: 64 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/**
 * Trades - records of buy/sell trades executed by users.
 */
export const trades = mysqlTable("trades", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  side: mysqlEnum("side", ["buy", "sell"]).notNull(),
  baseCoin: varchar("baseCoin", { length: 16 }).notNull(),  // e.g. BTC
  quoteCoin: varchar("quoteCoin", { length: 16 }).notNull(), // e.g. USDT
  amount: varchar("amount", { length: 64 }).notNull(),       // amount of base coin
  price: varchar("price", { length: 64 }).notNull(),         // price per unit at execution
  total: varchar("total", { length: 64 }).notNull(),         // total in quote coin
  status: mysqlEnum("status", ["completed", "failed"]).default("completed").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type InviteCode = typeof inviteCodes.$inferSelect;
export type InsertInviteCode = typeof inviteCodes.$inferInsert;
export type KycSubmission = typeof kycSubmissions.$inferSelect;
export type InsertKycSubmission = typeof kycSubmissions.$inferInsert;
export type WalletBalance = typeof walletBalances.$inferSelect;
export type InsertWalletBalance = typeof walletBalances.$inferInsert;
export type BalanceTransaction = typeof balanceTransactions.$inferSelect;
export type InsertBalanceTransaction = typeof balanceTransactions.$inferInsert;
/**
 * Notifications - in-app notifications for users.
 */
export const notifications = mysqlTable("notifications", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(), // target user (0 = broadcast to all)
  title: varchar("title", { length: 255 }).notNull(),
  message: text("message").notNull(),
  type: mysqlEnum("type", ["info", "success", "warning", "error", "trade", "kyc", "system"]).default("info").notNull(),
  isRead: boolean("isRead").default(false).notNull(),
  link: varchar("link", { length: 512 }), // optional link to navigate to
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/**
 * Device tokens - stores FCM push notification tokens per user.
 */
export const deviceTokens = mysqlTable("device_tokens", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  token: varchar("token", { length: 512 }).notNull(),
  platform: mysqlEnum("platform", ["android", "ios", "web"]).notNull(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Trade = typeof trades.$inferSelect;
export type InsertTrade = typeof trades.$inferInsert;
export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = typeof notifications.$inferInsert;
export type DeviceToken = typeof deviceTokens.$inferSelect;
export type InsertDeviceToken = typeof deviceTokens.$inferInsert;

/**
 * Per-user read receipts for broadcast notifications (userId = 0).
 * Instead of mutating the shared broadcast row's isRead flag, each user's
 * read state is stored here so one user cannot affect another's unread badge.
 */
export const notificationReads = mysqlTable("notification_reads", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  notificationId: int("notificationId").notNull(),
  readAt: timestamp("readAt").defaultNow().notNull(),
}, (table) => ({
  uniqueUserNotification: uniqueIndex("uq_notification_reads_user_notif").on(table.userId, table.notificationId),
}));

export type NotificationRead = typeof notificationReads.$inferSelect;
export type InsertNotificationRead = typeof notificationReads.$inferInsert;

/**
 * Two-factor authentication secrets and settings.
 */
export const twoFactorAuth = mysqlTable("two_factor_auth", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  secret: varchar("secret", { length: 255 }).notNull(),
  enabled: boolean("enabled").default(false).notNull(),
  backupCodes: text("backupCodes"), // JSON array of backup codes
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type TwoFactorAuth = typeof twoFactorAuth.$inferSelect;
export type InsertTwoFactorAuth = typeof twoFactorAuth.$inferInsert;

/**
 * Local authentication credentials for email/password login.
 */
export const authCredentials = mysqlTable("auth_credentials", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  passwordHash: varchar("passwordHash", { length: 255 }).notNull(),
  lastPasswordChange: timestamp("lastPasswordChange").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type AuthCredential = typeof authCredentials.$inferSelect;
export type InsertAuthCredential = typeof authCredentials.$inferInsert;

/**
 * Temporary signup sessions for storing TOTP secrets during registration.
 */
export const signupSessions = mysqlTable("signup_sessions", {
  id: int("id").autoincrement().primaryKey(),
  sessionId: varchar("sessionId", { length: 128 }).notNull().unique(),
  inviteCode: varchar("inviteCode", { length: 64 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  passwordHash: varchar("passwordHash", { length: 255 }).notNull(),
  totpSecret: varchar("totpSecret", { length: 255 }).notNull(),
  backupCodes: text("backupCodes").notNull(), // JSON array
  expiresAt: datetime("expiresAt").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type SignupSession = typeof signupSessions.$inferSelect;
export type InsertSignupSession = typeof signupSessions.$inferInsert;
