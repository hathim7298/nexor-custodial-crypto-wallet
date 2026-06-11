import { int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table for the legacy MySQL auth layer.
 *
 * This is the only table that remains in the legacy MySQL schema. It backs the
 * auth helpers in `server/db.ts` (`upsertUser`, `getUserByOpenId`,
 * `getUserByEmail`) that are still referenced by `server/_core/sdk.ts` and
 * `server/_core/oauth.ts`. All feature data (KYC, balances, trades,
 * notifications, device tokens, invite codes) lives in the live PostgreSQL
 * layer (`server/pgDb.ts`); the corresponding MySQL feature tables/helpers were
 * dead code and have been removed. This table is kept until the separate
 * auth-identity migration moves auth onto PostgreSQL too.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
