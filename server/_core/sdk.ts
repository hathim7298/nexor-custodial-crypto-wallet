import {
  COOKIE_NAME,
  ONE_YEAR_MS,
  PASSWORD_SESSION_TTL_MS,
  SESSION_RENEWAL_THRESHOLD_RATIO,
  APP_ID,
} from "@shared/const";
import { ForbiddenError } from "@shared/_core/errors";
import { parse as parseCookieHeader } from "cookie";
import type { Request, Response } from "express";
import { SignJWT, jwtVerify } from "jose";
import type { PgUser } from "../pgDb";
import {
  extendPgSession,
  getPgSessionByToken,
  getPgUserByOpenId,
} from "../pgDb";
import { getSessionCookieOptions } from "./cookies";
import { ENV } from "./env";

// Utility function
const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0;

export type SessionPayload = {
  openId: string;
  appId: string;
  name: string;
  pgSessionToken?: string;
};

class SDKServer {
  private parseCookies(cookieHeader: string | undefined) {
    if (!cookieHeader) {
      return new Map<string, string>();
    }

    const parsed = parseCookieHeader(cookieHeader);
    return new Map(Object.entries(parsed));
  }

  private getSessionSecret() {
    const secret = ENV.cookieSecret;
    if (!secret || secret.length < 32) {
      throw new Error(
        "[Auth] JWT_SECRET is not configured or is too short. Cannot sign or verify sessions."
      );
    }
    return new TextEncoder().encode(secret);
  }

  async signSession(
    payload: SessionPayload,
    options: { expiresInMs?: number } = {}
  ): Promise<string> {
    const issuedAt = Date.now();
    const expiresInMs = options.expiresInMs ?? ONE_YEAR_MS;
    const expirationSeconds = Math.floor((issuedAt + expiresInMs) / 1000);
    const secretKey = this.getSessionSecret();

    const jwtPayload: Record<string, unknown> = {
      openId: payload.openId,
      appId: payload.appId,
      name: payload.name,
    };
    if (payload.pgSessionToken) {
      jwtPayload.pgSessionToken = payload.pgSessionToken;
    }

    return new SignJWT(jwtPayload)
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setExpirationTime(expirationSeconds)
      .sign(secretKey);
  }

  async verifySession(
    cookieValue: string | undefined | null
  ): Promise<{ openId: string; appId: string; name: string; pgSessionToken?: string } | null> {
    if (!cookieValue) {
      console.warn("[Auth] Missing session cookie");
      return null;
    }

    try {
      const secretKey = this.getSessionSecret();
      const { payload } = await jwtVerify(cookieValue, secretKey, {
        algorithms: ["HS256"],
      });
      const { openId, appId, name, pgSessionToken } = payload as Record<string, unknown>;

      if (
        !isNonEmptyString(openId) ||
        !isNonEmptyString(appId) ||
        !isNonEmptyString(name) ||
        appId !== APP_ID
      ) {
        console.warn("[Auth] Session payload missing required fields or appId mismatch");
        return null;
      }

      return {
        openId,
        appId,
        name,
        pgSessionToken: isNonEmptyString(pgSessionToken) ? pgSessionToken : undefined,
      };
    } catch (error) {
      console.warn("[Auth] Session verification failed", String(error));
      return null;
    }
  }

  /**
   * Create a signed JWT for a password-based login.
   * Embeds the PG session token so it can be revoked on logout.
   */
  async createPasswordSessionJwt(opts: {
    openId: string;
    name: string;
    pgSessionToken: string;
    expiresInMs?: number;
  }): Promise<string> {
    return this.signSession(
      {
        openId: opts.openId,
        appId: APP_ID,
        name: opts.name,
        pgSessionToken: opts.pgSessionToken,
      },
      { expiresInMs: opts.expiresInMs }
    );
  }

  /**
   * Renews a DB-backed password session using sliding expiry. When the
   * remaining lifetime drops below the configured threshold, the `sessions`
   * row's `expires_at` is pushed out by a full TTL, a fresh JWT is signed with
   * the new expiry, and the session cookie is updated on the response.
   * No-ops (and never throws) if the session can't be extended.
   */
  private async maybeRenewPasswordSession(
    session: { openId: string; appId: string; name: string; pgSessionToken: string },
    pgSession: { expiresAt: Date },
    req: Request,
    res: Response
  ): Promise<void> {
    try {
      const now = Date.now();
      const remainingMs = new Date(pgSession.expiresAt).getTime() - now;
      const renewalThresholdMs =
        PASSWORD_SESSION_TTL_MS * SESSION_RENEWAL_THRESHOLD_RATIO;

      if (remainingMs > renewalThresholdMs) {
        return;
      }

      const newExpiresAt = new Date(now + PASSWORD_SESSION_TTL_MS);
      const extended = await extendPgSession(session.pgSessionToken, newExpiresAt);
      if (!extended) {
        return;
      }

      const jwt = await this.signSession(
        {
          openId: session.openId,
          appId: session.appId,
          name: session.name,
          pgSessionToken: session.pgSessionToken,
        },
        { expiresInMs: PASSWORD_SESSION_TTL_MS }
      );

      res.cookie(COOKIE_NAME, jwt, {
        ...getSessionCookieOptions(req),
        maxAge: PASSWORD_SESSION_TTL_MS,
      });
    } catch (error) {
      // Renewal is best-effort — a failure must never break authentication.
      console.warn("[Auth] Session renewal failed", String(error));
    }
  }

  async authenticateRequest(
    req: Request,
    res?: Response
  ): Promise<AuthenticatedUser> {
    const cookies = this.parseCookies(req.headers.cookie);
    const sessionCookie = cookies.get(COOKIE_NAME);
    const session = await this.verifySession(sessionCookie);

    if (!session) {
      throw ForbiddenError("Invalid session cookie");
    }

    // Every session must carry a server-side session record so that logout and
    // incident-response revocation work. Stateless JWTs (no pgSessionToken) are
    // rejected to force re-login and ensure a revocable record is created.
    if (!session.pgSessionToken) {
      throw ForbiddenError("Session requires re-authentication");
    }

    // Verify the DB-backed session record still exists (deleted on logout).
    const pgSession = await getPgSessionByToken(session.pgSessionToken);
    if (!pgSession) {
      throw ForbiddenError("Session has been revoked");
    }

    // Sliding expiry: extend the session when it nears the end of its TTL.
    if (res) {
      await this.maybeRenewPasswordSession(
        { ...session, pgSessionToken: session.pgSessionToken },
        pgSession,
        req,
        res
      );
    }

    const pgUser = await getPgUserByOpenId(session.openId);
    if (!pgUser) {
      throw ForbiddenError("User not found");
    }

    return toAuthenticatedUser(pgUser);
  }
}

/**
 * Strips server-only secrets (the password hash) off a persisted PostgreSQL
 * user row before it is handed to request handlers / returned to the client via
 * the `auth.me` query.
 */
function toAuthenticatedUser(user: PgUser): AuthenticatedUser {
  const { passwordHash: _passwordHash, ...safe } = user;
  // Every user resolved through `authenticateRequest` is looked up by a
  // non-empty session `openId`, so a missing value here indicates a corrupt
  // record rather than a normal state — fail closed instead of trusting it.
  if (!safe.openId) {
    throw ForbiddenError("User record is missing its identity");
  }
  return { ...safe, openId: safe.openId };
}

/** Result of `sdk.authenticateRequest` — the authenticated password user. */
export type AuthenticatedUser = Omit<PgUser, "passwordHash" | "email" | "openId"> & {
  // `openId` is nullable on the raw PG row, but every authenticated principal is
  // resolved by a non-empty session openId, so the auth view narrows it.
  openId: string;
  // `email` is nullable on the auth view; request handlers guard on its presence.
  email: string | null;
};

export const sdk = new SDKServer();
