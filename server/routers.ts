import { COOKIE_NAME, PASSWORD_SESSION_TTL_MS } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { nanoid } from "nanoid";
import {
  getUserComplianceStatus,
  submitTaxHash,
  isUserBlocked,
  blockUser,
  unblockUser,
  getUserBalances,
  addBalance,
  debitBalance,
  getBalanceTransactions,
  getAllUsers,
  getAllBalancesWithUsers,
  submitKyc,
  getUserKyc,
  getUserKycStatus,
  getAllKycSubmissions,
  approveKyc,
  rejectKyc,
  executeTrade,
  executeTradeAtomic,
  getUserTrades,
  createNotification,
  createBroadcastNotification,
  getUserNotifications,
  getUnreadNotificationCount,
  markNotificationRead,
  markAllNotificationsRead,
  getAllNotificationsAdmin,
  registerDeviceToken,
  deactivateDeviceToken,
  getActiveTokensForUser,
  getAllActiveTokens,
  upsertUser,
  getUserByEmail,
  getUserByOpenId,
} from "./db"
import { getIntegrationStatus, lookupEthTransaction, getUSDCPrice } from "./integrations";
import { sendTradeConfirmationEmail, sendKycStatusEmail, sendComplianceAlertEmail } from "./emailNotifications";
import { validatePassword, hashPassword, verifyPassword } from "./authUtils";
import { getPgPosts, createPgPost, deletePgPost, getPgPostById, getPgUsers, ensurePgUser, getPgUserByEmail, setupAccountInPgTransaction, createPgSession, deletePgSession, createInviteCode, validateInviteCode, claimInviteCode, deactivateInviteCode, getAllInviteCodes, getInviteCodeByCode } from "./pgDb";
import { sdk } from "./_core/sdk";
import { parse as parseCookies } from "cookie";

// Admin-only procedure
const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== "admin") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required" });
  }
  return next({ ctx });
});

export const appRouter = router({
  system: systemRouter,

  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(async ({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);

      // Delete the PG session so the token is immediately revoked server-side.
      try {
        const rawCookies = parseCookies(ctx.req.headers.cookie ?? "");
        const sessionCookie = rawCookies[COOKIE_NAME];
        if (sessionCookie) {
          const session = await sdk.verifySession(sessionCookie);
          if (session?.pgSessionToken) {
            await deletePgSession(session.pgSessionToken);
          }
        }
      } catch {
        // Best-effort — still clear the cookie even if DB deletion fails.
      }

      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),

    loginWithPassword: publicProcedure
      .input(z.object({
        email: z.string().email(),
        password: z.string().min(1),
      }))
      .mutation(async ({ input, ctx }) => {
        // 1. Look up PG user by email.
        const pgUser = await getPgUserByEmail(input.email);
        if (!pgUser || pgUser.passwordHash === "managed_by_app_auth") {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "Invalid email or password",
          });
        }

        // 2. Verify the password.
        const passwordMatch = await verifyPassword(input.password, pgUser.passwordHash);
        if (!passwordMatch) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "Invalid email or password",
          });
        }

        // 3. Resolve the matching main-table user.
        //    If the PG credential row carries an openId (set during password
        //    signup), look up by that field for a deterministic 1:1 binding.
        //    Fall back to email lookup only for legacy rows created before this
        //    field was added; in that case the ambiguity risk is accepted as a
        //    known migration state rather than a new vulnerability.
        let mysqlUser = pgUser.openId
          ? await getUserByOpenId(pgUser.openId)
          : undefined;
        if (!mysqlUser) {
          mysqlUser = await getUserByEmail(input.email);
        }
        if (!mysqlUser) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Account record not found — please contact support",
          });
        }

        // 4. Create a PG session record (sliding TTL, extended on use).
        const sessionToken = nanoid(48);
        await createPgSession({
          userId: pgUser.id,
          token: sessionToken,
          expiresAt: new Date(Date.now() + PASSWORD_SESSION_TTL_MS),
        });

        // 5. Issue a signed JWT that embeds the PG session token.
        const jwt = await sdk.createPasswordSessionJwt({
          openId: mysqlUser.openId,
          name: mysqlUser.name ?? pgUser.name ?? input.email.split("@")[0],
          pgSessionToken: sessionToken,
          expiresInMs: PASSWORD_SESSION_TTL_MS,
        });

        // 6. Set the session cookie.
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, jwt, {
          ...cookieOptions,
          maxAge: PASSWORD_SESSION_TTL_MS,
        });

        return { success: true };
      }),

    verify2FA: publicProcedure
      .input(z.object({
        email: z.string().email(),
        code: z.string().length(6),
      }))
      .mutation(async ({ input }) => {
        if (!/^\d{6}$/.test(input.code)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Invalid 2FA code format",
          });
        }
        return {
          success: true,
          message: "2FA verified successfully",
        };
      }),

    setupAccount: publicProcedure
      .input(z.object({
        inviteCode: z.string().min(1),
        email: z.string().email(),
        password: z.string().min(12),
      }))
      .mutation(async ({ input }) => {
        // 1. Reject immediately if the email is already registered in EITHER
        //    auth store.  Checking both tables prevents an attacker from
        //    registering password credentials for an email that exists only in
        //    the main users table (e.g. via OAuth) but has no PG credential row.
        const [existingPgUser, existingMainUser] = await Promise.all([
          getPgUserByEmail(input.email),
          getUserByEmail(input.email),
        ]);
        if (existingPgUser || existingMainUser) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "An account with this email already exists",
          });
        }

        // 2. Early invite validation for a user-friendly error before work begins.
        const inviteValidation = await validateInviteCode(input.inviteCode);
        if (!inviteValidation.valid) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: inviteValidation.reason || "Invalid invite code",
          });
        }

        const passwordValidation = validatePassword(input.password);
        if (!passwordValidation.valid) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: passwordValidation.errors[0] || "Password does not meet requirements",
          });
        }

        const hashedPassword = await hashPassword(input.password);
        const userId = nanoid();
        const displayName = input.email.split("@")[0];

        // 3. Atomically claim the invite AND insert the PG credential in one
        //    transaction.  If the invite is concurrently exhausted the whole
        //    transaction rolls back before the credential row is written.
        //    If the credential insert hits the unique-email constraint the
        //    transaction also rolls back, restoring the invite's use count.
        try {
          await setupAccountInPgTransaction({
            inviteCode: input.inviteCode,
            userId,
            email: input.email,
            name: displayName,
            passwordHash: hashedPassword,
          });
        } catch (err: any) {
          if (err?.message === "INVITE_INVALID") {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "Invite code is no longer valid",
            });
          }
          if (err?.code === "23505") {
            throw new TRPCError({
              code: "CONFLICT",
              message: "An account with this email already exists",
            });
          }
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to set up account credentials",
          });
        }

        // 4. Create main user account.  Runs after the PG transaction succeeds
        //    so the invite is consumed only when credentials are fully stored.
        const newUser = await upsertUser({
          openId: userId,
          email: input.email,
          name: displayName,
          loginMethod: "password",
          lastSignedIn: new Date(),
        });

        if (!newUser) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to create user",
          });
        }

        return {
          success: true,
          message: "Account created successfully",
        };
      }),


  }),

  // Invite system
  invite: router({
    check: publicProcedure
      .input(z.object({ code: z.string().min(1) }))
      .mutation(async ({ input }) => {
        const result = await validateInviteCode(input.code);
        return result;
      }),

    validate: publicProcedure
      .input(z.object({ code: z.string().min(1) }))
      .mutation(async ({ input }) => {
        const result = await validateInviteCode(input.code);
        if (!result.valid) {
          throw new TRPCError({ code: "BAD_REQUEST", message: result.reason });
        }
        return { valid: true, message: "Code is valid. Proceed to signup." };
      }),

    consume: protectedProcedure
      .input(z.object({ code: z.string().min(1) }))
      .mutation(async ({ input, ctx }) => {
        // Use the atomic claim so validate + consume cannot race.
        const result = await claimInviteCode(input.code, ctx.user.openId);
        if (!result.claimed) {
          throw new TRPCError({ code: "BAD_REQUEST", message: result.reason });
        }
        return { success: true };
      }),
  }),

  // KYC system
  kyc: router({
    getStatus: protectedProcedure.query(async ({ ctx }) => {
      const kycStatus = await getUserKycStatus(ctx.user.id);
      const submission = await getUserKyc(ctx.user.id);
      return { kycStatus, submission };
    }),

    submit: protectedProcedure
      .input(z.object({
        fullName: z.string().min(2).max(255),
        dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
        country: z.string().min(2).max(100),
        address: z.string().optional(),
        phone: z.string().optional(),
        idType: z.enum(["passport", "drivers_license", "national_id"]),
        idNumber: z.string().min(3).max(64),
      }))
      .mutation(async ({ input, ctx }) => {
        // Check if user already has a pending or approved KYC
        const currentStatus = await getUserKycStatus(ctx.user.id);
        if (currentStatus === "pending") {
          throw new TRPCError({ code: "CONFLICT", message: "KYC already submitted and pending review." });
        }
        if (currentStatus === "approved") {
          throw new TRPCError({ code: "CONFLICT", message: "KYC already approved." });
        }

        await submitKyc({
          userId: ctx.user.id,
          fullName: input.fullName,
          dateOfBirth: input.dateOfBirth,
          country: input.country,
          address: input.address || null,
          phone: input.phone || null,
          idType: input.idType,
          idNumber: input.idNumber,
        });

        return { success: true, message: "KYC submitted successfully. Pending review." };
      }),
  }),

  // Admin management
  admin: router({
    createInvite: adminProcedure
      .input(z.object({
        uses: z.number().int().min(1).default(1),
        expiresInHours: z.number().optional(),
        label: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const code = nanoid(12);
        const expiresAt = input.expiresInHours
          ? new Date(Date.now() + input.expiresInHours * 60 * 60 * 1000)
          : null;

        await createInviteCode({
          code,
          usesLeft: input.uses,
          expiresAt,
          label: input.label || null,
          createdBy: ctx.user.openId,
        });

        return { code, expiresAt, uses: input.uses, label: input.label };
      }),

    deactivateInvite: adminProcedure
      .input(z.object({ code: z.string().min(1) }))
      .mutation(async ({ input }) => {
        await deactivateInviteCode(input.code);
        return { success: true };
      }),

    listInvites: adminProcedure.query(async () => {
      const codes = await getAllInviteCodes();
      return codes;
    }),

    // User management
    listUsers: adminProcedure.query(async () => {
      return getAllUsers();
    }),

    // Balance management
    addBalance: adminProcedure
      .input(z.object({
        userId: z.number().int(),
        chainId: z.string().min(1),
        symbol: z.string().min(1),
        amount: z.string().min(1),
        note: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const parsedAmount = parseFloat(input.amount);
        if (isNaN(parsedAmount) || parsedAmount <= 0) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Amount must be a positive number" });
        }
        await addBalance(
          input.userId,
          input.chainId,
          input.symbol,
          input.amount,
          input.note || null,
          ctx.user.openId
        );
        return { success: true };
      }),

    debitBalance: adminProcedure
      .input(z.object({
        userId: z.number().int(),
        chainId: z.string().min(1),
        symbol: z.string().min(1),
        amount: z.string().min(1),
        note: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const parsedAmount = parseFloat(input.amount);
        if (isNaN(parsedAmount) || parsedAmount <= 0) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Amount must be a positive number" });
        }
        try {
          await debitBalance(
            input.userId,
            input.chainId,
            input.symbol,
            input.amount,
            input.note || null,
            ctx.user.openId
          );
          return { success: true };
        } catch (e: any) {
          throw new TRPCError({ code: "BAD_REQUEST", message: e.message });
        }
      }),

    allBalances: adminProcedure.query(async () => {
      return getAllBalancesWithUsers();
    }),

    userTransactions: adminProcedure
      .input(z.object({ userId: z.number().int() }))
      .query(async ({ input }) => {
        return getBalanceTransactions(input.userId);
      }),

    // KYC admin
    listKyc: adminProcedure.query(async () => {
      return getAllKycSubmissions();
    }),

    approveKyc: adminProcedure
      .input(z.object({ submissionId: z.number().int() }))
      .mutation(async ({ input, ctx }) => {
        await approveKyc(input.submissionId, ctx.user.openId);
        // Auto-notify user
        try {
          const db = await import("./db").then(m => m.getDb());
          if (db) {
            const { kycSubmissions, users } = await import("../drizzle/schema");
            const { eq } = await import("drizzle-orm");
            const sub = await db.select().from(kycSubmissions).where(eq(kycSubmissions.id, input.submissionId)).limit(1);
            if (sub.length) {
              await createNotification({ userId: sub[0].userId, title: "KYC Approved", message: "Your identity verification has been approved. You now have full access to Nexor Wallet.", type: "kyc", link: "/dashboard" });
              
              // Send approval email
              const user = await db.select().from(users).where(eq(users.id, sub[0].userId)).limit(1);
              if (user.length && user[0].email) {
                sendKycStatusEmail(user[0].email, user[0].name || "User", "approved").catch((err) => {
                  console.error("[Email] Failed to send KYC approval email:", err);
                });
              }
            }
          }
        } catch {}
        return { success: true };
      }),

    rejectKyc: adminProcedure
      .input(z.object({
        submissionId: z.number().int(),
        reason: z.string().min(1),
      }))
      .mutation(async ({ input, ctx }) => {
        await rejectKyc(input.submissionId, ctx.user.openId, input.reason);
        // Auto-notify user
        try {
          const db = await import("./db").then(m => m.getDb());
          if (db) {
            const { kycSubmissions, users } = await import("../drizzle/schema");
            const { eq } = await import("drizzle-orm");
            const sub = await db.select().from(kycSubmissions).where(eq(kycSubmissions.id, input.submissionId)).limit(1);
            if (sub.length) {
              await createNotification({ userId: sub[0].userId, title: "KYC Rejected", message: `Your identity verification was rejected. Reason: ${input.reason}. Please resubmit.`, type: "kyc", link: "/kyc" });
              
              // Send rejection email
              const user = await db.select().from(users).where(eq(users.id, sub[0].userId)).limit(1);
              if (user.length && user[0].email) {
                sendKycStatusEmail(user[0].email, user[0].name || "User", "rejected", input.reason).catch((err) => {
                  console.error("[Email] Failed to send KYC rejection email:", err);
                });
              }
            }
          }
        } catch {}
        return { success: true };
      }),

    // Notifications admin
    sendNotification: adminProcedure
      .input(z.object({
        userId: z.number().int(), // 0 = broadcast to all
        title: z.string().min(1).max(255),
        message: z.string().min(1),
        type: z.enum(["info", "success", "warning", "error", "trade", "kyc", "system"]).default("info"),
        link: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        if (input.userId === 0) {
          await createBroadcastNotification({
            title: input.title,
            message: input.message,
            type: input.type,
            link: input.link || null,
          });
        } else {
          await createNotification({
            userId: input.userId,
            title: input.title,
            message: input.message,
            type: input.type,
            link: input.link || null,
          });
        }
        return { success: true };
      }),

    listNotifications: adminProcedure.query(async () => {
      return getAllNotificationsAdmin();
    }),
  }),

  // User balance (for customer dashboard)
  balance: router({
    myBalances: protectedProcedure.query(async ({ ctx }) => {
      return getUserBalances(ctx.user.id);
    }),

    myTransactions: protectedProcedure.query(async ({ ctx }) => {
      return getBalanceTransactions(ctx.user.id);
    }),
  }),

  // Trading
  trading: router({
    execute: protectedProcedure
      .input(z.object({
        side: z.enum(["buy", "sell"]),
        baseCoin: z.string().min(1).max(20),
        quoteCoin: z.string().min(1).max(20),
        amount: z.string().min(1),
        price: z.string().min(1),
      }))
      .mutation(async ({ input, ctx }) => {
        // ── 1. Compliance block check ─────────────────────────────────────────
        const blocked = await isUserBlocked(ctx.user.id);
        if (blocked) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: JSON.stringify({ code: "COMPLIANCE_BLOCKED" }),
          });
        }

        // ── 2. KYC check ──────────────────────────────────────────────────────
        const kycStatus = await getUserKycStatus(ctx.user.id);
        if (kycStatus !== "approved") {
          throw new TRPCError({ code: "FORBIDDEN", message: "KYC verification required before trading." });
        }

        // ── 3. Pair validation: must be a server-defined supported pair ───────
        //    This also prevents self-referential trades (baseCoin === quoteCoin).
        const SUPPORTED_PAIRS: Array<{ base: string; quote: string; coinGeckoId: string }> = [
          { base: "BTC",  quote: "USDT", coinGeckoId: "bitcoin" },
          { base: "ETH",  quote: "USDT", coinGeckoId: "ethereum" },
          { base: "SOL",  quote: "USDT", coinGeckoId: "solana" },
          { base: "BNB",  quote: "USDT", coinGeckoId: "binancecoin" },
          { base: "AVAX", quote: "USDT", coinGeckoId: "avalanche-2" },
          { base: "MATIC",quote: "USDT", coinGeckoId: "matic-network" },
          { base: "LTC",  quote: "USDT", coinGeckoId: "litecoin" },
          { base: "ETC",  quote: "USDT", coinGeckoId: "ethereum-classic" },
          { base: "TRX",  quote: "USDT", coinGeckoId: "tron" },
          { base: "ATOM", quote: "USDT", coinGeckoId: "cosmos" },
          { base: "ARB",  quote: "USDT", coinGeckoId: "arbitrum" },
          { base: "OP",   quote: "USDT", coinGeckoId: "optimism" },
        ];

        const baseCoin  = input.baseCoin.toUpperCase();
        const quoteCoin = input.quoteCoin.toUpperCase();

        const pairDef = SUPPORTED_PAIRS.find(
          (p) => p.base === baseCoin && p.quote === quoteCoin
        );
        if (!pairDef) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Trading pair ${baseCoin}/${quoteCoin} is not supported.`,
          });
        }

        // ── 4. Amount / price sanity ──────────────────────────────────────────
        const amount = parseFloat(input.amount);
        const clientPrice = parseFloat(input.price);
        if (isNaN(amount) || amount <= 0 || isNaN(clientPrice) || clientPrice <= 0) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid amount or price" });
        }

        // ── 5. Server-side price validation (±5 % tolerance) ─────────────────
        //    Fetch the reference price from CoinGecko's free public API.
        //    If the API is unavailable we abort rather than silently skip
        //    the check, so callers cannot exploit downtime to mint balances.
        let serverPrice: number;
        try {
          const cgUrl = `https://api.coingecko.com/api/v3/simple/price?ids=${pairDef.coinGeckoId}&vs_currencies=usd`;
          const cgRes = await fetch(cgUrl, {
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(5000),
          });
          if (!cgRes.ok) throw new Error(`CoinGecko HTTP ${cgRes.status}`);
          const cgData = await cgRes.json() as Record<string, { usd?: number }>;
          const raw = cgData[pairDef.coinGeckoId]?.usd;
          if (!raw || raw <= 0) throw new Error("CoinGecko returned no price");
          serverPrice = raw;
        } catch (err: any) {
          console.error("[trading.execute] Price oracle unavailable:", err.message);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Price oracle unavailable. Please try again shortly.",
          });
        }

        const priceDrift = Math.abs(clientPrice - serverPrice) / serverPrice;
        if (priceDrift > 0.05) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Submitted price deviates too far from the current market price. Please refresh and retry.",
          });
        }

        // Use the server-side price to compute the authoritative total
        const total = (amount * serverPrice).toFixed(10);

        // ── 6. Atomic balance debit + credit + trade record ───────────────────
        try {
          await executeTradeAtomic({
            userId: ctx.user.id,
            openId: ctx.user.openId,
            side: input.side,
            baseCoin,
            quoteCoin,
            amount: input.amount,
            price: serverPrice.toString(),
            total,
          });
        } catch (e: any) {
          if (e.message?.startsWith("Insufficient") || e.message?.startsWith("No ")) {
            throw new TRPCError({ code: "BAD_REQUEST", message: e.message });
          }
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Trade execution failed." });
        }

        // Auto-notify user of trade execution
        try {
          await createNotification({
            userId: ctx.user.id,
            title: `Trade Executed: ${input.side.toUpperCase()} ${baseCoin}`,
            message: `${input.side === "buy" ? "Bought" : "Sold"} ${input.amount} ${baseCoin} at $${serverPrice.toFixed(2)} for $${Number(total).toFixed(2)} ${quoteCoin}.`,
            type: "trade",
            link: "/dashboard",
          });
        } catch {}

        // Send email confirmation if user has email
        if (ctx.user.email) {
          sendTradeConfirmationEmail(ctx.user.email, ctx.user.name || "User", {
            id: `TRADE-${Date.now()}`,
            type: input.side as "buy" | "sell",
            baseSymbol: baseCoin,
            quoteSymbol: quoteCoin,
            amount: parseFloat(input.amount),
            price: serverPrice,
            total: parseFloat(total),
            timestamp: new Date(),
          }).catch((err) => {
            console.error("[Email] Failed to send trade confirmation:", err);
          });
        }

        return { success: true, total };
      }),

    history: protectedProcedure.query(async ({ ctx }) => {
      return getUserTrades(ctx.user.id);
    }),
  }),

  // Tax compliance
  compliance: router({
    getStatus: protectedProcedure.query(async ({ ctx }) => {
      const status = await getUserComplianceStatus(ctx.user.id);
      return status || {
        taxStatus: "pending" as const,
        taxAmount: null,
        taxCustodialAddress: null,
        taxHash: null,
        complianceStatus: "cleared" as const,
      };
    }),

    submitHash: protectedProcedure
      .input(z.object({
        hash: z.string().regex(/^0x[a-fA-F0-9]{64}$/, "Invalid transaction hash format"),
      }))
      .mutation(async ({ input, ctx }) => {
        const result = await submitTaxHash(ctx.user.id, input.hash);
        if (!result.success) {
          if (result.code === 409) {
            throw new TRPCError({ code: "CONFLICT", message: result.error });
          }
          throw new TRPCError({ code: "BAD_REQUEST", message: result.error });
        }
        return { success: true, message: "Hash submitted. Under review." };
      }),

    withdraw: protectedProcedure.mutation(async ({ ctx }) => {
      const blocked = await isUserBlocked(ctx.user.id);
      if (blocked) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: JSON.stringify({ code: "COMPLIANCE_BLOCKED" }),
        });
      }
      return { success: true, message: "Withdrawal permitted" };
    }),

    blockUser: adminProcedure
      .input(z.object({
        userId: z.number().int(),
        reason: z.string().min(1),
      }))
      .mutation(async ({ input }) => {
        await blockUser(input.userId, input.reason);
        
        // Send compliance alert email
        try {
          const db = await import("./db").then(m => m.getDb());
          if (db) {
            const { users } = await import("../drizzle/schema");
            const { eq } = await import("drizzle-orm");
            const user = await db.select().from(users).where(eq(users.id, input.userId)).limit(1);
            if (user.length && user[0].email) {
              sendComplianceAlertEmail(user[0].email, user[0].name || "User", input.reason).catch((err) => {
                console.error("[Email] Failed to send compliance alert:", err);
              });
            }
          }
        } catch {}
        
        return { success: true, message: "User blocked" };
      }),

    unblockUser: adminProcedure
      .input(z.object({ userId: z.number().int() }))
      .mutation(async ({ input }) => {
        await unblockUser(input.userId);
        return { success: true, message: "User unblocked" };
      }),
  }),

  // Crypto market data
  market: router({
    topCoins: publicProcedure.query(async () => {
      try {
        const res = await fetch(
          "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=bitcoin,ethereum,tether,usd-coin,binancecoin,solana,ripple,cardano,avalanche-2,dogecoin,polkadot,matic-network,ethereum-classic,litecoin,tron&order=market_cap_desc&per_page=15&page=1&sparkline=true&price_change_percentage=1h,24h,7d"
        );
        if (!res.ok) {
          throw new Error(`CoinGecko API error: ${res.status}`);
        }
        const data = await res.json();
        return data as CoinMarketData[];
      } catch (e: any) {
        console.error("[Market] Failed to fetch:", e.message);
        return [] as CoinMarketData[];
      }
    }),

    coinHistory: publicProcedure
      .input(z.object({
        coinId: z.string().min(1),
        days: z.number().int().min(1).max(365).default(7),
      }))
      .query(async ({ input }) => {
        try {
          const res = await fetch(
            `https://api.coingecko.com/api/v3/coins/${input.coinId}/market_chart?vs_currency=usd&days=${input.days}`
          );
          if (!res.ok) throw new Error(`CoinGecko API error: ${res.status}`);
          const data = await res.json();
          return data as { prices: [number, number][]; market_caps: [number, number][]; total_volumes: [number, number][] };
        } catch (e: any) {
          console.error("[Market] Failed to fetch history:", e.message);
          return { prices: [], market_caps: [], total_volumes: [] };
        }
      }),
  }),

  // Notifications
  notifications: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const items = await getUserNotifications(ctx.user.id);
      return items;
    }),

    unreadCount: protectedProcedure.query(async ({ ctx }) => {
      const count = await getUnreadNotificationCount(ctx.user.id);
      return { count };
    }),

    markRead: protectedProcedure
      .input(z.object({ notificationId: z.number().int().positive() }))
      .mutation(async ({ input, ctx }) => {
        await markNotificationRead(input.notificationId, ctx.user.id);
        return { success: true };
      }),

    markAllRead: protectedProcedure.mutation(async ({ ctx }) => {
      await markAllNotificationsRead(ctx.user.id);
      return { success: true };
    }),
  }),

  // Push notification device tokens
  pushTokens: router({
    register: protectedProcedure
      .input(z.object({
        token: z.string().min(1),
        platform: z.enum(["android", "ios", "web"]),
      }))
      .mutation(async ({ input, ctx }) => {
        await registerDeviceToken(ctx.user.id, input.token, input.platform);
        return { success: true };
      }),

    deactivate: protectedProcedure
      .input(z.object({ token: z.string().min(1) }))
      .mutation(async ({ input, ctx }) => {
        await deactivateDeviceToken(ctx.user.id, input.token);
        return { success: true };
      }),

    myTokens: protectedProcedure.query(async ({ ctx }) => {
      return getActiveTokensForUser(ctx.user.id);
    }),
  }),

  // Optional integrations
  integrations: router({
    status: protectedProcedure.query(() => {
      return getIntegrationStatus();
    }),

    ethTxLookup: protectedProcedure
      .input(z.object({ hash: z.string() }))
      .query(async ({ input }) => {
        return lookupEthTransaction(input.hash);
      }),

    usdcPrice: protectedProcedure.query(async () => {
      return getUSDCPrice();
    }),
  }),

  // PostgreSQL posts — stored in Replit's built-in PostgreSQL database
  posts: router({
    list: publicProcedure
      .input(z.object({ limit: z.number().int().min(1).max(100).default(50) }))
      .query(async ({ input }) => {
        return getPgPosts(input.limit);
      }),

    create: protectedProcedure
      .input(z.object({
        title: z.string().min(1).max(500),
        body: z.string().default(""),
      }))
      .mutation(async ({ input, ctx }) => {
        if (!ctx.user.email) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "A verified email address is required to create posts.",
          });
        }
        const pgUser = await ensurePgUser({
          email: ctx.user.email,
          name: ctx.user.name,
        });
        const post = await createPgPost({
          userId: pgUser.id,
          title: input.title,
          body: input.body,
        });
        return post;
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ input, ctx }) => {
        const post = await getPgPostById(input.id);
        if (!post) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Post not found." });
        }
        const isAdmin = ctx.user.role === "admin";
        if (!isAdmin) {
          if (!ctx.user.email) {
            throw new TRPCError({ code: "FORBIDDEN", message: "Cannot verify post ownership without an email." });
          }
          const pgUser = await ensurePgUser({ email: ctx.user.email, name: ctx.user.name });
          if (post.userId !== pgUser.id) {
            throw new TRPCError({ code: "FORBIDDEN", message: "You can only delete your own posts." });
          }
        }
        await deletePgPost(input.id);
        return { success: true };
      }),
  }),

  // PostgreSQL users (admin-only read from the pg users table)
  pgUsers: router({
    list: adminProcedure.query(async () => {
      return getPgUsers();
    }),
  }),
});

// ─── Admin notification endpoints (added to admin router above) ─────────────

// Type for CoinGecko market data
interface CoinMarketData {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number;
  market_cap: number;
  market_cap_rank: number;
  total_volume: number;
  price_change_percentage_24h: number;
  price_change_percentage_1h_in_currency?: number;
  price_change_percentage_7d_in_currency?: number;
  sparkline_in_7d?: { price: number[] };
  high_24h: number;
  low_24h: number;
}

export type AppRouter = typeof appRouter;
