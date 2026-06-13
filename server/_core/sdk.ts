import {
  AXIOS_TIMEOUT_MS,
  COOKIE_NAME,
  ONE_YEAR_MS,
  PASSWORD_SESSION_TTL_MS,
  SESSION_RENEWAL_THRESHOLD_RATIO,
} from "@shared/const";
import { ForbiddenError } from "@shared/_core/errors";
import axios, { type AxiosInstance } from "axios";
import { parse as parseCookieHeader } from "cookie";
import type { Request, Response } from "express";
import { SignJWT, jwtVerify } from "jose";
import type { PgUser } from "../pgDb";
import {
  extendPgSession,
  getPgSessionByToken,
  getPgUserByOpenId,
  upsertPgUserFromAuth,
} from "../pgDb";
import { getSessionCookieOptions } from "./cookies";
import { ENV } from "./env";
import type {
  ExchangeTokenRequest,
  ExchangeTokenResponse,
  GetUserInfoResponse,
  GetUserInfoWithJwtRequest,
  GetUserInfoWithJwtResponse,
} from "./types/manusTypes";
// Utility function
const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0;

export type SessionPayload = {
  openId: string;
  appId: string;
  name: string;
  pgSessionToken?: string;
};

const EXCHANGE_TOKEN_PATH = `/webdev.v1.WebDevAuthPublicService/ExchangeToken`;
const GET_USER_INFO_PATH = `/webdev.v1.WebDevAuthPublicService/GetUserInfo`;
const GET_USER_INFO_WITH_JWT_PATH = `/webdev.v1.WebDevAuthPublicService/GetUserInfoWithJwt`;

class OAuthService {
  constructor(private client: ReturnType<typeof axios.create>) {
    console.log("[OAuth] Initialized with baseURL:", ENV.oAuthServerUrl);
    if (!ENV.oAuthServerUrl) {
      console.error(
        "[OAuth] ERROR: OAUTH_SERVER_URL is not configured! Set OAUTH_SERVER_URL environment variable."
      );
    }
  }

  private decodeState(state: string): { redirectUri: string; nonce?: string; returnPath?: string } {
    try {
      const decoded = atob(state);
      const parsed = JSON.parse(decoded);
      if (typeof parsed === "object" && parsed !== null && typeof parsed.redirectUri === "string") {
        return {
          redirectUri: parsed.redirectUri,
          nonce: typeof parsed.nonce === "string" ? parsed.nonce : undefined,
          returnPath: typeof parsed.returnPath === "string" ? parsed.returnPath : undefined,
        };
      }
      return { redirectUri: decoded };
    } catch {
      return { redirectUri: "" };
    }
  }

  async getTokenByCode(
    code: string,
    state: string
  ): Promise<ExchangeTokenResponse> {
    const payload: ExchangeTokenRequest = {
      clientId: ENV.appId,
      grantType: "authorization_code",
      code,
      redirectUri: this.decodeState(state).redirectUri,
    };

    const { data } = await this.client.post<ExchangeTokenResponse>(
      EXCHANGE_TOKEN_PATH,
      payload
    );

    return data;
  }

  async getUserInfoByToken(
    token: ExchangeTokenResponse
  ): Promise<GetUserInfoResponse> {
    const { data } = await this.client.post<GetUserInfoResponse>(
      GET_USER_INFO_PATH,
      {
        accessToken: token.accessToken,
      }
    );

    return data;
  }
}

const createOAuthHttpClient = (): AxiosInstance =>
  axios.create({
    baseURL: ENV.oAuthServerUrl,
    timeout: AXIOS_TIMEOUT_MS,
  });

class SDKServer {
  private readonly client: AxiosInstance;
  private readonly oauthService: OAuthService;

  constructor(client: AxiosInstance = createOAuthHttpClient()) {
    this.client = client;
    this.oauthService = new OAuthService(this.client);
  }

  private deriveLoginMethod(
    platforms: unknown,
    fallback: string | null | undefined
  ): string | null {
    if (fallback && fallback.length > 0) return fallback;
    if (!Array.isArray(platforms) || platforms.length === 0) return null;
    const set = new Set<string>(
      platforms.filter((p): p is string => typeof p === "string")
    );
    if (set.has("REGISTERED_PLATFORM_EMAIL")) return "email";
    if (set.has("REGISTERED_PLATFORM_GOOGLE")) return "google";
    if (set.has("REGISTERED_PLATFORM_APPLE")) return "apple";
    if (
      set.has("REGISTERED_PLATFORM_MICROSOFT") ||
      set.has("REGISTERED_PLATFORM_AZURE")
    )
      return "microsoft";
    if (set.has("REGISTERED_PLATFORM_GITHUB")) return "github";
    const first = Array.from(set)[0];
    return first ? first.toLowerCase() : null;
  }

  /**
   * Exchange OAuth authorization code for access token
   * @example
   * const tokenResponse = await sdk.exchangeCodeForToken(code, state);
   */
  async exchangeCodeForToken(
    code: string,
    state: string
  ): Promise<ExchangeTokenResponse> {
    return this.oauthService.getTokenByCode(code, state);
  }

  decodeOAuthState(state: string): { redirectUri: string; nonce?: string; returnPath?: string } {
    return (this.oauthService as any).decodeState(state);
  }

  /**
   * Get user information using access token
   * @example
   * const userInfo = await sdk.getUserInfo(tokenResponse.accessToken);
   */
  async getUserInfo(accessToken: string): Promise<GetUserInfoResponse> {
    const data = await this.oauthService.getUserInfoByToken({
      accessToken,
    } as ExchangeTokenResponse);
    const loginMethod = this.deriveLoginMethod(
      (data as any)?.platforms,
      (data as any)?.platform ?? data.platform ?? null
    );
    return {
      ...(data as any),
      platform: loginMethod,
      loginMethod,
    } as GetUserInfoResponse;
  }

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

  /**
   * Create a session token for a Manus user openId
   * @example
   * const sessionToken = await sdk.createSessionToken(userInfo.openId);
   */
  async createSessionToken(
    openId: string,
    options: { expiresInMs?: number; name?: string } = {}
  ): Promise<string> {
    return this.signSession(
      {
        openId,
        appId: ENV.appId,
        name: options.name || "",
      },
      options
    );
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
        appId !== ENV.appId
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
        appId: ENV.appId,
        name: opts.name,
        pgSessionToken: opts.pgSessionToken,
      },
      { expiresInMs: opts.expiresInMs }
    );
  }

  async getUserInfoWithJwt(
    jwtToken: string
  ): Promise<GetUserInfoWithJwtResponse> {
    const payload: GetUserInfoWithJwtRequest = {
      jwtToken,
      projectId: ENV.appId,
    };

    const { data } = await this.client.post<GetUserInfoWithJwtResponse>(
      GET_USER_INFO_WITH_JWT_PATH,
      payload
    );

    const loginMethod = this.deriveLoginMethod(
      (data as any)?.platforms,
      (data as any)?.platform ?? data.platform ?? null
    );
    return {
      ...(data as any),
      platform: loginMethod,
      loginMethod,
    } as GetUserInfoWithJwtResponse;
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
    // Regular authentication flow
    const cookies = this.parseCookies(req.headers.cookie);
    const sessionCookie = cookies.get(COOKIE_NAME);
    const session = await this.verifySession(sessionCookie);

    if (!session) {
      throw ForbiddenError("Invalid session cookie");
    }

    // Cron sessions are validated separately below (they carry no pgSessionToken).
    const isCron = session.openId.startsWith(CRON_OPEN_ID_PREFIX);

    // Every non-cron session must carry a server-side session record so that
    // logout and incident-response revocation work for ALL session types —
    // including OAuth sessions issued before this requirement was enforced.
    // Stateless JWTs (no pgSessionToken) are rejected to force re-login and
    // ensure a revocable record is created. This closes the gap where an
    // attacker who obtained a legacy stateless cookie could use it indefinitely
    // even after the real user logs out.
    if (!isCron && !session.pgSessionToken) {
      throw ForbiddenError("Session requires re-authentication");
    }

    // Verify the DB-backed session record still exists (deleted on logout).
    if (session.pgSessionToken) {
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
    }

    if (isCron) {
      const userInfo = await this.getUserInfoWithJwt(sessionCookie ?? "");
      const taskUid = userInfo.taskUid ?? null;
      if (!taskUid) {
        throw ForbiddenError("Cron session missing task_uid");
      }
      return buildCronUser(userInfo);
    }

    const sessionUserId = session.openId;
    let pgUser = await getPgUserByOpenId(sessionUserId);

    // If the user has no PostgreSQL identity row yet, sync it from the OAuth
    // server. This is the first-login path for OAuth users — the session JWT is
    // already valid, but the durable user record must be created/linked here.
    if (!pgUser) {
      try {
        const userInfo = await this.getUserInfoWithJwt(sessionCookie ?? "");
        if (!isNonEmptyString(userInfo.email)) {
          throw new Error("OAuth user info is missing an email address");
        }
        pgUser = await upsertPgUserFromAuth({
          openId: userInfo.openId,
          email: userInfo.email,
          name: userInfo.name || null,
          loginMethod: userInfo.loginMethod ?? userInfo.platform ?? null,
        });
      } catch (error) {
        console.error("[Auth] Failed to sync user from OAuth:", error);
        throw ForbiddenError("Failed to sync user info");
      }
    }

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
  // Every user resolved through `authenticateRequest` is looked up or created by
  // a non-empty session `openId`, so a missing value here indicates a corrupt
  // record rather than a normal state — fail closed instead of trusting it.
  if (!safe.openId) {
    throw ForbiddenError("User record is missing its identity");
  }
  return { ...safe, openId: safe.openId };
}

const CRON_OPEN_ID_PREFIX = "cron_";

/** Result of `sdk.authenticateRequest`. Cron callbacks set `isCron=true` and `taskUid`; see `references/periodic-updates.md`. */
export type AuthenticatedUser = Omit<PgUser, "passwordHash" | "email" | "openId"> & {
  // `openId` is nullable on the raw PG row (lazily-created shadow rows omit it),
  // but every authenticated principal is resolved by a non-empty session openId,
  // so the auth view narrows it to a guaranteed string.
  openId: string;
  // `email` is nullable on the auth view: synthetic users (cron) have none,
  // and request handlers already guard on its presence.
  email: string | null;
  taskUid?: string;
  isCron?: boolean;
};

function buildCronUser(
  userInfo: GetUserInfoWithJwtResponse
): AuthenticatedUser {
  const now = new Date();
  return {
    id: -1,
    openId: userInfo.openId,
    name: userInfo.name || "Manus Scheduled Task",
    email: null,
    loginMethod: null,
    role: "user",
    kycStatus: "none",
    taxStatus: "pending",
    taxAmount: null,
    taxCustodialAddress: null,
    taxHash: null,
    complianceStatus: "cleared",
    createdAt: now,
    taskUid: userInfo.taskUid ?? undefined,
    isCron: true,
  };
}

export const sdk = new SDKServer();
