import { COOKIE_NAME, PASSWORD_SESSION_TTL_MS } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { ENV } from "./_core/env";
import type { TrpcContext } from "./_core/context";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { nanoid } from "nanoid";
import { getIntegrationStatus, lookupEthTransaction, getUSDCPrice } from "./integrations";
import { sendTradeConfirmationEmail, sendKycStatusEmail, sendComplianceAlertEmail } from "./emailNotifications";
import { validatePassword, hashPassword, verifyPassword } from "./authUtils";
import {
  getPgPostsByUser,
  createPgPost,
  deletePgPost,
  getPgPostById,
  getPgUsers,
  getPgUserById,
  ensurePgUser,
  getPgUserByEmail,
  updateUserPassword,
  deletePgSessionsForUser,
  setupAccountInPgTransaction,
  createPgSession,
  deletePgSession,
  createInviteCode,
  validateInviteCode,
  claimInviteCode,
  deactivateInviteCode,
  getAllInviteCodes,
  getInviteCodeByCode,
  getUserComplianceStatus,
  submitTaxHash,
  isUserBlocked,
  blockUser,
  unblockUser,
  getUserBalances,
  addBalance,
  debitBalance,
  getBalanceTransactions,
  createUsdcDeposit,
  approveUsdcDeposit,
  deleteUsdcDeposit,
  listUsdcDeposits,
  clearBalance,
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
  incrementLoginRateLimit,
  clearLoginRateLimits,
  hasAnyAdminUser,
  insertOwnerAdminAccount,
  getAddressBook,
  addAddressBookEntry,
  deleteAddressBookEntry,
  getDepositAddresses,
  getAllDepositAddresses,
  setDepositAddress,
  deleteDepositAddress,
  getLinkedWallets,
  getAllLinkedWallets,
  createLinkedWallet,
  deleteLinkedWallet,
  getWatchlist,
  addWatchlistItem,
  removeWatchlistItem,
  getPriceAlerts,
  createPriceAlert,
  deletePriceAlert,
  markPriceAlertTriggered,
} from "./pgDb";
import { sdk } from "./_core/sdk";
import { parse as parseCookies } from "cookie";
import { timingSafeEqual } from "node:crypto";

// ── DB-backed login rate limiter ──────────────────────────────────────────────
// Attempts are persisted in PostgreSQL so limits survive process restarts and
// are enforced uniformly across all app instances.
// Keys: 'ip:<addr>' (per source IP), 'email:<addr>' (per account), 'global'.
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15-minute rolling window
const MAX_ATTEMPTS_PER_IP = 20;
const MAX_ATTEMPTS_PER_EMAIL = 10;
const MAX_ATTEMPTS_GLOBAL = 500; // gross-traffic cap across all users

async function checkAndIncrementLoginAttempts(ip: string, email: string): Promise<void> {
  const emailKey = email.toLowerCase();

  // Increment all three counters in parallel then enforce limits.
  const [ipCount, emailCount, globalCount] = await Promise.all([
    incrementLoginRateLimit(`ip:${ip}`, LOGIN_WINDOW_MS),
    incrementLoginRateLimit(`email:${emailKey}`, LOGIN_WINDOW_MS),
    incrementLoginRateLimit("global", LOGIN_WINDOW_MS),
  ]);

  if (globalCount > MAX_ATTEMPTS_GLOBAL) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "Too many login attempts. Please try again later.",
    });
  }
  if (ipCount > MAX_ATTEMPTS_PER_IP) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "Too many login attempts. Please try again later.",
    });
  }
  if (emailCount > MAX_ATTEMPTS_PER_EMAIL) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "Too many login attempts for this account. Please try again later.",
    });
  }
}

async function doResetLoginAttempts(ip: string, email: string): Promise<void> {
  // Best-effort — failure must not break the login success path.
  clearLoginRateLimits([`ip:${ip}`, `email:${email.toLowerCase()}`, "global"]).catch(() => {});
}

// Returns the canonical client IP as determined by Express after trust-proxy
// has been configured (app.set("trust proxy", 1) in index.ts). Do NOT fall
// back to raw x-forwarded-for parsing here — Express handles that correctly.
function getClientIp(req: import("express").Request): string {
  return req.ip ?? req.socket.remoteAddress ?? "unknown";
}

// Constant-time string comparison for secret/token checks so a caller cannot
// learn how much of a secret matched by measuring response timing.
function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

// Admin-only procedure
const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== "admin") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required" });
  }
  return next({ ctx });
});

// Resolve the authenticated user to their PostgreSQL `users` row id.
//
// Auth identity now lives entirely in PostgreSQL, so `ctx.user` already maps to
// a real `users` row. Resolving by email via `ensurePgUser` (rather than reading
// `ctx.user.id` directly) keeps a single, stable lookup that also lazily
// reconstructs the row in the rare case it is missing, guaranteeing a consistent
// id across submit/admin-review/read flows.
async function resolvePgUserId(ctx: { user: NonNullable<TrpcContext["user"]> }): Promise<number> {
  if (!ctx.user.email) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Your account has no email on file, which is required for this action.",
    });
  }
  const pgUser = await ensurePgUser({ email: ctx.user.email, name: ctx.user.name });
  return pgUser.id;
}

// Server-side allowlist of chain ids accepted for address-book entries. Mirrors
// the client CHAIN_REGISTRY ids without importing client code into the server.
const VALID_CHAIN_IDS = [
  "btc", "eth", "bnb", "matic", "avax", "arb", "op", "base", "sol", "atom", "ltc", "trx",
] as const;

// EVM chains share the 0x…40-hex address format. Admin deposit-address
// overrides are restricted to these so the address can be strictly validated
// (a wrong deposit address means lost funds).
const EVM_CHAIN_IDS = ["eth", "bnb", "matic", "avax", "arb", "op", "base"] as const;
const EVM_ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;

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
        const clientIp = getClientIp(ctx.req);

        // 0. Rate-limit before any DB work to slow credential stuffing.
        await checkAndIncrementLoginAttempts(clientIp, input.email);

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

        // Clear rate-limit counters on successful credential check.
        await doResetLoginAttempts(clientIp, input.email);

        // 3. The PG credential row IS the user record now that auth identity
        //    lives entirely in PostgreSQL. It must carry a stable openId (set at
        //    signup) so the issued session can be resolved on later requests via
        //    getPgUserByOpenId in authenticateRequest.
        const openId = pgUser.openId;
        if (!openId) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Account record is missing its identity — please contact support",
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
          openId,
          name: pgUser.name ?? input.email.split("@")[0],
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

    setupAccount: publicProcedure
      .input(z.object({
        inviteCode: z.string().min(1),
        email: z.string().email(),
        password: z.string().min(12),
        // Only used by the gated owner-bootstrap path; ignored otherwise.
        bootstrapToken: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        // 0. Owner bootstrap: a one-time path to create the FIRST admin account
        //    without an invite. Because it grants admin, it is broken-access-
        //    control-sensitive and is gated by BOTH a high-entropy secret
        //    (OWNER_BOOTSTRAP_TOKEN) and the configured OWNER_EMAIL, and only
        //    while no admin exists yet. The token — not the email — is the proof
        //    of authority: knowing the owner's email is never enough. The path
        //    closes permanently once any admin exists, and the feature is off
        //    unless the token env var is set. The client `?owner=1` shortcut
        //    only changes which form is shown, never who becomes admin.
        const bootstrapToken = ENV.ownerBootstrapToken;
        const ownerEmail = ENV.ownerEmail.trim().toLowerCase();
        const canonicalEmail = input.email.trim().toLowerCase();
        const providedToken = (input.bootstrapToken ?? "").trim();
        const isOwnerBootstrap =
          bootstrapToken.length > 0 &&
          ownerEmail.length > 0 &&
          canonicalEmail === ownerEmail &&
          safeEqual(providedToken, bootstrapToken);
        if (isOwnerBootstrap && !(await hasAnyAdminUser())) {
          if (await getPgUserByEmail(canonicalEmail)) {
            throw new TRPCError({
              code: "CONFLICT",
              message: "An account with this email already exists",
            });
          }
          const ownerPasswordValidation = validatePassword(input.password);
          if (!ownerPasswordValidation.valid) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message:
                ownerPasswordValidation.errors[0] ||
                "Password does not meet requirements",
            });
          }
          try {
            await insertOwnerAdminAccount({
              email: canonicalEmail,
              name: canonicalEmail.split("@")[0],
              passwordHash: await hashPassword(input.password),
              openId: nanoid(),
            });
          } catch (err: any) {
            if (err?.code === "23505") {
              throw new TRPCError({
                code: "CONFLICT",
                message: "An account with this email already exists",
              });
            }
            throw new TRPCError({
              code: "INTERNAL_SERVER_ERROR",
              message: "Failed to create owner account",
            });
          }
          return {
            success: true,
            message: "Owner admin account created successfully",
          };
        }

        // 1. Validate the invite code first — before revealing whether the email
        //    is registered. Checking email existence before invite validation
        //    creates a side channel that lets unauthenticated callers enumerate
        //    registered accounts with a dummy invite code.
        const inviteValidation = await validateInviteCode(input.inviteCode);
        if (!inviteValidation.valid) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: inviteValidation.reason || "Invalid invite code",
          });
        }

        // 2. With a valid invite in hand, reject duplicate emails. PostgreSQL is
        //    the single auth store, so one lookup covers every account.
        const existingPgUser = await getPgUserByEmail(input.email);
        if (existingPgUser) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "An account with this email already exists",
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

        // The PG transaction above already persisted the full user record
        // (email, name, password hash, openId, loginMethod) in the single
        // PostgreSQL auth store, so no further account creation is needed.
        return {
          success: true,
          message: "Account created successfully",
        };
      }),

    // Change the signed-in user's account (login) password. Requires the
    // current password so a stolen session alone cannot take over the account.
    changePassword: protectedProcedure
      .input(z.object({
        currentPassword: z.string().min(1).max(256),
        newPassword: z.string().min(12).max(256),
      }))
      .mutation(async ({ input, ctx }) => {
        if (!ctx.user.email) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: "Not signed in" });
        }
        const dbUser = await getPgUserByEmail(ctx.user.email);
        if (!dbUser) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Account not found" });
        }
        // Externally-managed accounts have no local password to change.
        if (dbUser.passwordHash === "managed_by_app_auth") {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "This account does not use a sign-in password.",
          });
        }
        const currentOk = await verifyPassword(
          input.currentPassword,
          dbUser.passwordHash
        );
        if (!currentOk) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "Current password is incorrect",
          });
        }
        const validation = validatePassword(input.newPassword);
        if (!validation.valid) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              validation.errors[0] || "Password does not meet requirements",
          });
        }
        const sameAsOld = await verifyPassword(
          input.newPassword,
          dbUser.passwordHash
        );
        if (sameAsOld) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "New password must be different from your current password",
          });
        }
        await updateUserPassword(dbUser.id, await hashPassword(input.newPassword));
        // Revoke all sessions (including this one) so every device must
        // re-authenticate with the new password.
        await deletePgSessionsForUser(dbUser.id);
        return { success: true };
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
      const pgUserId = await resolvePgUserId(ctx);
      const kycStatus = await getUserKycStatus(pgUserId);
      const submission = await getUserKyc(pgUserId);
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
        const pgUserId = await resolvePgUserId(ctx);
        // Check if user already has a pending or approved KYC
        const currentStatus = await getUserKycStatus(pgUserId);
        if (currentStatus === "pending") {
          throw new TRPCError({ code: "CONFLICT", message: "KYC already submitted and pending review." });
        }
        if (currentStatus === "approved") {
          throw new TRPCError({ code: "CONFLICT", message: "KYC already approved." });
        }

        await submitKyc({
          userId: pgUserId,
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

    // Deposit address overrides — admin assigns the receive/deposit address a
    // user sees for a given EVM chain, replacing their seed-derived address.
    listDepositAddresses: adminProcedure.query(async () => {
      return getAllDepositAddresses();
    }),

    setDepositAddress: adminProcedure
      .input(
        z.object({
          userId: z.number().int().positive(),
          chainId: z.enum(EVM_CHAIN_IDS),
          address: z
            .string()
            .trim()
            .regex(EVM_ADDRESS_RE, "Must be a valid EVM address (0x + 40 hex)."),
        })
      )
      .mutation(async ({ input, ctx }) => {
        return setDepositAddress({
          userId: input.userId,
          chainId: input.chainId,
          address: input.address,
          adminId: await resolvePgUserId(ctx),
          adminEmail: ctx.user.email ?? null,
        });
      }),

    deleteDepositAddress: adminProcedure
      .input(
        z.object({
          userId: z.number().int().positive(),
          chainId: z.enum(EVM_CHAIN_IDS),
        })
      )
      .mutation(async ({ input, ctx }) => {
        await deleteDepositAddress({
          userId: input.userId,
          chainId: input.chainId,
          adminId: await resolvePgUserId(ctx),
          adminEmail: ctx.user.email ?? null,
        });
        return { success: true };
      }),

    // Linked wallets — admin assigns ADDITIONAL, separately-labeled receive-only
    // wallets shown alongside the user's seed-derived addresses. Multiple are
    // allowed per user and none replace the seed-derived/override addresses.
    listLinkedWallets: adminProcedure.query(async () => {
      return getAllLinkedWallets();
    }),

    createLinkedWallet: adminProcedure
      .input(
        z.object({
          userId: z.number().int().positive(),
          chainId: z.enum(EVM_CHAIN_IDS),
          tokenSymbol: z
            .string()
            .trim()
            .max(16)
            .optional()
            .transform((v) => (v ? v.toUpperCase() : null)),
          address: z
            .string()
            .trim()
            .regex(EVM_ADDRESS_RE, "Must be a valid EVM address (0x + 40 hex)."),
          label: z.string().trim().min(1).max(128),
          description: z
            .string()
            .trim()
            .max(1000)
            .optional()
            .transform((v) => (v ? v : null)),
        })
      )
      .mutation(async ({ input, ctx }) => {
        return createLinkedWallet({
          userId: input.userId,
          chainId: input.chainId,
          tokenSymbol: input.tokenSymbol,
          address: input.address,
          label: input.label,
          description: input.description,
          adminId: await resolvePgUserId(ctx),
          adminEmail: ctx.user.email ?? null,
        });
      }),

    deleteLinkedWallet: adminProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ input, ctx }) => {
        const removed = await deleteLinkedWallet({
          id: input.id,
          adminId: await resolvePgUserId(ctx),
          adminEmail: ctx.user.email ?? null,
        });
        if (!removed) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Linked wallet not found",
          });
        }
        return { success: true };
      }),

    // USDC-equivalent deposits — admin records a USDC credit for a user with a
    // source network (ETH/BSC) and an approval status. "approved" credits the
    // wallet immediately; "pending" only records it until approved later.
    listUsdcDeposits: adminProcedure.query(async () => {
      return listUsdcDeposits();
    }),

    createUsdcDeposit: adminProcedure
      .input(
        z.object({
          userId: z.number().int().positive(),
          network: z.enum(["eth", "bsc"]),
          // Strict positive decimal: rejects partial parses like "1abc" and
          // non-finite values like "Infinity" that parseFloat would accept.
          amount: z
            .string()
            .trim()
            .max(64, "Amount is too long")
            .regex(/^\d+(\.\d+)?$/, "Amount must be a positive decimal number")
            .refine((v) => Number(v) > 0, "Amount must be greater than zero"),
          status: z.enum(["pending", "approved"]),
          note: z.string().trim().max(500).optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        return createUsdcDeposit({
          userId: input.userId,
          network: input.network,
          amount: input.amount,
          status: input.status,
          note: input.note || null,
          adminOpenId: ctx.user.openId,
        });
      }),

    approveUsdcDeposit: adminProcedure
      .input(z.object({ depositId: z.number().int().positive() }))
      .mutation(async ({ input, ctx }) => {
        try {
          return await approveUsdcDeposit(input.depositId, ctx.user.openId);
        } catch (e: any) {
          throw new TRPCError({ code: "BAD_REQUEST", message: e.message });
        }
      }),

    deleteUsdcDeposit: adminProcedure
      .input(z.object({ depositId: z.number().int().positive() }))
      .mutation(async ({ input }) => {
        try {
          await deleteUsdcDeposit(input.depositId);
          return { success: true };
        } catch (e: any) {
          throw new TRPCError({ code: "BAD_REQUEST", message: e.message });
        }
      }),

    // Atomically zero out a single user/chain balance (the "Clear" action in
    // the All Balances tab). Uses a row-locked server-side debit so a stale
    // client amount can't leave a residual balance.
    clearBalance: adminProcedure
      .input(
        z.object({
          userId: z.number().int().positive(),
          chainId: z.string().min(1).max(32),
        })
      )
      .mutation(async ({ input, ctx }) => {
        try {
          return await clearBalance({
            userId: input.userId,
            chainId: input.chainId,
            adminOpenId: ctx.user.openId,
          });
        } catch (e: any) {
          throw new TRPCError({ code: "BAD_REQUEST", message: e.message });
        }
      }),

    // KYC admin
    listKyc: adminProcedure.query(async () => {
      return getAllKycSubmissions();
    }),

    approveKyc: adminProcedure
      .input(z.object({ submissionId: z.number().int() }))
      .mutation(async ({ input, ctx }) => {
        const { userId } = await approveKyc(input.submissionId, ctx.user.openId);
        // Auto-notify user
        try {
          await createNotification({ userId, title: "KYC Approved", message: "Your identity verification has been approved. You now have full access to Nexor Wallet.", type: "kyc", link: "/dashboard" });

          // Send approval email
          const user = await getPgUserById(userId);
          if (user && user.email) {
            sendKycStatusEmail(user.email, user.name || "User", "approved").catch((err) => {
              console.error("[Email] Failed to send KYC approval email:", err);
            });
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
        const { userId } = await rejectKyc(input.submissionId, ctx.user.openId, input.reason);
        // Auto-notify user
        try {
          await createNotification({ userId, title: "KYC Rejected", message: `Your identity verification was rejected. Reason: ${input.reason}. Please resubmit.`, type: "kyc", link: "/kyc" });

          // Send rejection email
          const user = await getPgUserById(userId);
          if (user && user.email) {
            sendKycStatusEmail(user.email, user.name || "User", "rejected", input.reason).catch((err) => {
              console.error("[Email] Failed to send KYC rejection email:", err);
            });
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
      return getUserBalances(await resolvePgUserId(ctx));
    }),

    myTransactions: protectedProcedure.query(async ({ ctx }) => {
      return getBalanceTransactions(await resolvePgUserId(ctx));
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
        const pgUserId = await resolvePgUserId(ctx);
        // ── 1. Compliance block check ─────────────────────────────────────────
        const blocked = await isUserBlocked(pgUserId);
        if (blocked) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: JSON.stringify({ code: "COMPLIANCE_BLOCKED" }),
          });
        }

        // ── 2. KYC check ──────────────────────────────────────────────────────
        const kycStatus = await getUserKycStatus(pgUserId);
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
            userId: pgUserId,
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
            userId: pgUserId,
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
      return getUserTrades(await resolvePgUserId(ctx));
    }),
  }),

  // Tax compliance
  compliance: router({
    getStatus: protectedProcedure.query(async ({ ctx }) => {
      const status = await getUserComplianceStatus(await resolvePgUserId(ctx));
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
        const result = await submitTaxHash(await resolvePgUserId(ctx), input.hash);
        if (!result.success) {
          if (result.code === 409) {
            throw new TRPCError({ code: "CONFLICT", message: result.error });
          }
          throw new TRPCError({ code: "BAD_REQUEST", message: result.error });
        }
        return { success: true, message: "Hash submitted. Under review." };
      }),

    withdraw: protectedProcedure.mutation(async ({ ctx }) => {
      const blocked = await isUserBlocked(await resolvePgUserId(ctx));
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
          const user = await getPgUserById(input.userId);
          if (user && user.email) {
            sendComplianceAlertEmail(user.email, user.name || "User", input.reason).catch((err) => {
              console.error("[Email] Failed to send compliance alert:", err);
            });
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

  // Saved send recipients (address book)
  addressBook: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return getAddressBook(await resolvePgUserId(ctx));
    }),

    add: protectedProcedure
      .input(z.object({
        label: z.string().trim().min(1).max(64),
        chainId: z.enum(VALID_CHAIN_IDS),
        address: z.string().trim().min(10).max(128),
      }))
      .mutation(async ({ input, ctx }) => {
        return addAddressBookEntry({
          userId: await resolvePgUserId(ctx),
          label: input.label,
          chainId: input.chainId,
          address: input.address,
        });
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ input, ctx }) => {
        await deleteAddressBookEntry(input.id, await resolvePgUserId(ctx));
        return { success: true };
      }),
  }),

  // Admin-assigned deposit address overrides (read-only for the user). Always
  // scoped to the caller — never accepts a userId.
  depositAddress: router({
    mine: protectedProcedure.query(async ({ ctx }) => {
      return getDepositAddresses(await resolvePgUserId(ctx));
    }),
  }),

  // Linked wallets (admin-assigned, additive, read-only for the user). Always
  // scoped to the caller — never accepts a userId.
  linkedWallet: router({
    mine: protectedProcedure.query(async ({ ctx }) => {
      return getLinkedWallets(await resolvePgUserId(ctx));
    }),
  }),

  // Coin watchlist
  watchlist: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return getWatchlist(await resolvePgUserId(ctx));
    }),

    add: protectedProcedure
      .input(z.object({
        coinId: z.string().trim().min(1).max(64),
        symbol: z.string().trim().min(1).max(16),
      }))
      .mutation(async ({ input, ctx }) => {
        const row = await addWatchlistItem({
          userId: await resolvePgUserId(ctx),
          coinId: input.coinId,
          symbol: input.symbol,
        });
        return row ?? { duplicate: true as const };
      }),

    remove: protectedProcedure
      .input(z.object({ coinId: z.string().trim().min(1).max(64) }))
      .mutation(async ({ input, ctx }) => {
        await removeWatchlistItem(input.coinId, await resolvePgUserId(ctx));
        return { success: true };
      }),
  }),

  // Price alerts (best-effort, evaluated client-side while dashboard is open)
  alerts: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return getPriceAlerts(await resolvePgUserId(ctx));
    }),

    create: protectedProcedure
      .input(z.object({
        coinId: z.string().trim().min(1).max(64),
        symbol: z.string().trim().min(1).max(16),
        targetPrice: z.number().positive().finite(),
        direction: z.enum(["above", "below"]),
      }))
      .mutation(async ({ input, ctx }) => {
        return createPriceAlert({
          userId: await resolvePgUserId(ctx),
          coinId: input.coinId,
          symbol: input.symbol,
          targetPrice: input.targetPrice.toString(),
          direction: input.direction,
        });
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ input, ctx }) => {
        await deletePriceAlert(input.id, await resolvePgUserId(ctx));
        return { success: true };
      }),

    markTriggered: protectedProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ input, ctx }) => {
        await markPriceAlertTriggered(input.id, await resolvePgUserId(ctx));
        return { success: true };
      }),
  }),

  // Notifications
  notifications: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const items = await getUserNotifications(await resolvePgUserId(ctx));
      return items;
    }),

    unreadCount: protectedProcedure.query(async ({ ctx }) => {
      const count = await getUnreadNotificationCount(await resolvePgUserId(ctx));
      return { count };
    }),

    markRead: protectedProcedure
      .input(z.object({ notificationId: z.number().int().positive() }))
      .mutation(async ({ input, ctx }) => {
        await markNotificationRead(input.notificationId, await resolvePgUserId(ctx));
        return { success: true };
      }),

    markAllRead: protectedProcedure.mutation(async ({ ctx }) => {
      await markAllNotificationsRead(await resolvePgUserId(ctx));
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
        await registerDeviceToken(await resolvePgUserId(ctx), input.token, input.platform);
        return { success: true };
      }),

    deactivate: protectedProcedure
      .input(z.object({ token: z.string().min(1) }))
      .mutation(async ({ input, ctx }) => {
        await deactivateDeviceToken(await resolvePgUserId(ctx), input.token);
        return { success: true };
      }),

    myTokens: protectedProcedure.query(async ({ ctx }) => {
      return getActiveTokensForUser(await resolvePgUserId(ctx));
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
    list: protectedProcedure
      .input(z.object({ limit: z.number().int().min(1).max(100).default(50) }))
      .query(async ({ input, ctx }) => {
        if (!ctx.user.email) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "A verified email address is required to list posts.",
          });
        }
        const pgUser = await ensurePgUser({ email: ctx.user.email, name: ctx.user.name });
        const posts = await getPgPostsByUser(pgUser.id);
        return posts.slice(0, input.limit);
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
