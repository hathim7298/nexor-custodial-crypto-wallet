// The auth SDK reads JWT_SECRET / VITE_APP_ID off `ENV` at import time, so they
// must be present before `./_core/sdk` is (dynamically) imported below.
process.env.JWT_SECRET = "test-session-secret-at-least-32-chars-long";
process.env.VITE_APP_ID = "test-app";

import { describe, expect, it, vi, beforeEach } from "vitest";
import type { Request, Response } from "express";
import {
  COOKIE_NAME,
  PASSWORD_SESSION_TTL_MS,
  SESSION_RENEWAL_THRESHOLD_RATIO,
} from "../shared/const";

// The renewal path only touches the Postgres session/user helpers; mock them so
// the test exercises `authenticateRequest` / `maybeRenewPasswordSession` without
// a real database or network round-trip.
vi.mock("./pgDb", () => ({
  getPgSessionByToken: vi.fn(),
  extendPgSession: vi.fn(),
  getPgUserByOpenId: vi.fn(),
  upsertPgUserFromAuth: vi.fn(),
}));

const { getPgSessionByToken, extendPgSession, getPgUserByOpenId } = await import(
  "./pgDb"
);
const { sdk } = await import("./_core/sdk");

const OPEN_ID = "renewal-user";
const PG_SESSION_TOKEN = "pg-session-token";

const fakePgUser = {
  id: 1,
  openId: OPEN_ID,
  email: "renew@example.com",
  name: "Renew User",
  passwordHash: "hashed-password",
  loginMethod: "email",
  role: "user",
  kycStatus: "none",
  taxStatus: "pending",
  taxAmount: null,
  taxCustodialAddress: null,
  taxHash: null,
  complianceStatus: "cleared",
  createdAt: new Date(),
};

type CookieCall = {
  name: string;
  value: string;
  options: Record<string, unknown>;
};

async function buildSessionCookieHeader(): Promise<string> {
  const jwt = await sdk.signSession(
    {
      openId: OPEN_ID,
      appId: "test-app",
      name: "Renew User",
      pgSessionToken: PG_SESSION_TOKEN,
    },
    { expiresInMs: PASSWORD_SESSION_TTL_MS }
  );
  return `${COOKIE_NAME}=${jwt}`;
}

function createReqRes(cookieHeader: string): {
  req: Request;
  res: Response;
  setCookies: CookieCall[];
} {
  const setCookies: CookieCall[] = [];
  const req = {
    protocol: "https",
    headers: { cookie: cookieHeader },
  } as unknown as Request;
  const res = {
    cookie: (name: string, value: string, options: Record<string, unknown>) => {
      setCookies.push({ name, value, options });
    },
    clearCookie: vi.fn(),
  } as unknown as Response;
  return { req, res, setCookies };
}

describe("session renewal (sliding expiry)", () => {
  beforeEach(() => {
    vi.mocked(getPgSessionByToken).mockReset();
    vi.mocked(extendPgSession).mockReset();
    vi.mocked(getPgUserByOpenId).mockReset();
    vi.mocked(getPgUserByOpenId).mockResolvedValue(fakePgUser as any);
  });

  it("leaves a session that is not near expiry untouched (no DB write, no new cookie)", async () => {
    const now = Date.now();
    // Plenty of lifetime left — well above the renewal threshold.
    vi.mocked(getPgSessionByToken).mockResolvedValue({
      expiresAt: new Date(now + PASSWORD_SESSION_TTL_MS),
    } as any);

    const cookieHeader = await buildSessionCookieHeader();
    const { req, res, setCookies } = createReqRes(cookieHeader);

    const user = await sdk.authenticateRequest(req, res);

    expect(user.openId).toBe(OPEN_ID);
    expect(extendPgSession).not.toHaveBeenCalled();
    expect(setCookies).toHaveLength(0);
  });

  it("extends expires_at and refreshes the cookie when within the renewal threshold", async () => {
    const now = Date.now();
    // Inside the renewal window (remaining lifetime < threshold ratio of TTL).
    const oldExpiresAt = new Date(
      now + PASSWORD_SESSION_TTL_MS * SESSION_RENEWAL_THRESHOLD_RATIO * 0.5
    );
    vi.mocked(getPgSessionByToken).mockResolvedValue({
      expiresAt: oldExpiresAt,
    } as any);
    vi.mocked(extendPgSession).mockResolvedValue({
      expiresAt: new Date(now + PASSWORD_SESSION_TTL_MS),
    } as any);

    const cookieHeader = await buildSessionCookieHeader();
    const { req, res, setCookies } = createReqRes(cookieHeader);

    const user = await sdk.authenticateRequest(req, res);

    expect(user.openId).toBe(OPEN_ID);

    // The DB row's expiry is pushed out beyond its old value.
    expect(extendPgSession).toHaveBeenCalledTimes(1);
    const [token, newExpiresAt] = vi.mocked(extendPgSession).mock.calls[0];
    expect(token).toBe(PG_SESSION_TOKEN);
    expect(newExpiresAt).toBeInstanceOf(Date);
    expect((newExpiresAt as Date).getTime()).toBeGreaterThan(
      oldExpiresAt.getTime()
    );

    // A refreshed session cookie is set on the response.
    expect(setCookies).toHaveLength(1);
    expect(setCookies[0]?.name).toBe(COOKIE_NAME);
    expect(typeof setCookies[0]?.value).toBe("string");
    expect(setCookies[0]?.value.length).toBeGreaterThan(0);
    expect(setCookies[0]?.options).toMatchObject({
      maxAge: PASSWORD_SESSION_TTL_MS,
      httpOnly: true,
      path: "/",
      sameSite: "none",
      secure: true,
    });

    // The refreshed cookie is a valid session JWT carrying the same identity.
    const verified = await sdk.verifySession(setCookies[0]?.value);
    expect(verified?.openId).toBe(OPEN_ID);
    expect(verified?.pgSessionToken).toBe(PG_SESSION_TOKEN);
  });

  it("is best-effort: authentication still succeeds if the DB extend fails", async () => {
    const now = Date.now();
    vi.mocked(getPgSessionByToken).mockResolvedValue({
      expiresAt: new Date(
        now + PASSWORD_SESSION_TTL_MS * SESSION_RENEWAL_THRESHOLD_RATIO * 0.5
      ),
    } as any);
    vi.mocked(extendPgSession).mockRejectedValue(new Error("db unavailable"));

    const cookieHeader = await buildSessionCookieHeader();
    const { req, res, setCookies } = createReqRes(cookieHeader);

    const user = await sdk.authenticateRequest(req, res);

    expect(user.openId).toBe(OPEN_ID);
    expect(extendPgSession).toHaveBeenCalledTimes(1);
    // The renewal failed, so no refreshed cookie should have been emitted.
    expect(setCookies).toHaveLength(0);
  });

  it("never resurrects an already-expired/revoked session via the renewal path", async () => {
    // getPgSessionByToken returns undefined for expired or deleted sessions.
    vi.mocked(getPgSessionByToken).mockResolvedValue(undefined as any);

    const cookieHeader = await buildSessionCookieHeader();
    const { req, res, setCookies } = createReqRes(cookieHeader);

    await expect(sdk.authenticateRequest(req, res)).rejects.toThrow(
      /revoked/i
    );

    // Renewal must not run for a session that is no longer valid.
    expect(extendPgSession).not.toHaveBeenCalled();
    expect(setCookies).toHaveLength(0);
  });
});
