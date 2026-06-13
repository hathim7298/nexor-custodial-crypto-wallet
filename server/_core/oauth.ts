import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import crypto from "crypto";
import type { Express, Request, Response } from "express";
import { nanoid } from "nanoid";
import { upsertPgUserFromAuth, createPgSession } from "../pgDb";
import { ENV } from "./env";
import { NONCE_COOKIE, getNonceCookieOptions, getSessionCookieOptions } from "./cookies";
import { sdk } from "./sdk";
import { sendLoginEmail } from "../emailNotifications";

function getQueryParam(req: Request, key: string): string | undefined {
  const value = req.query[key];
  return typeof value === "string" ? value : undefined;
}

function getNonceCookie(req: Request): string | undefined {
  const raw = req.headers.cookie ?? "";
  const pairs = raw.split(";");
  for (const pair of pairs) {
    const [k, v] = pair.trim().split("=");
    if (k === NONCE_COOKIE && v) return decodeURIComponent(v);
  }
  return undefined;
}

export function registerOAuthRoutes(app: Express) {
  app.get("/api/oauth/initiate", (req: Request, res: Response) => {
    const returnPath = getQueryParam(req, "returnPath");

    // The sign-in portal (manus.im) is a different host from the RPC API
    // (api.manus.im / OAUTH_SERVER_URL). Do NOT fall back to the API host —
    // it 404s on /app-auth and would silently break login. Fail loudly instead.
    const oauthPortalUrl = process.env.VITE_OAUTH_PORTAL_URL ?? "";
    const appId = ENV.appId;
    if (!oauthPortalUrl || !appId) {
      res.status(500).json({ error: "OAuth is not configured on the server" });
      return;
    }

    // Behind Replit's proxy, `req.protocol` is "http" and same-origin GET
    // requests usually omit the Origin header, so the naive fallback produced
    // an `http://` callback URL that breaks the Manus sign-in. Trust the
    // proxy-supplied forwarded protocol/host to reconstruct the public origin.
    const forwardedProto = (req.headers["x-forwarded-proto"] as string | undefined)
      ?.split(",")[0]
      ?.trim();
    const forwardedHost = (req.headers["x-forwarded-host"] as string | undefined)
      ?.split(",")[0]
      ?.trim();
    const proto = forwardedProto || req.protocol;
    const host = forwardedHost || req.headers.host;
    const origin = req.headers.origin ?? `${proto}://${host}`;
    const redirectUri = `${origin}/api/oauth/callback`;

    const nonce = crypto.randomBytes(32).toString("hex");

    const statePayload = JSON.stringify({
      redirectUri,
      ...(returnPath ? { returnPath } : {}),
      nonce,
    });
    const state = Buffer.from(statePayload).toString("base64");

    const loginUrl = new URL(`${oauthPortalUrl}/app-auth`);
    loginUrl.searchParams.set("appId", appId);
    loginUrl.searchParams.set("redirectUri", redirectUri);
    loginUrl.searchParams.set("state", state);
    loginUrl.searchParams.set("type", "signIn");

    res.cookie(NONCE_COOKIE, nonce, getNonceCookieOptions(req));
    res.json({ url: loginUrl.toString() });
  });

  app.get("/api/oauth/callback", async (req: Request, res: Response) => {
    const code = getQueryParam(req, "code");
    const state = getQueryParam(req, "state");

    if (!code || !state) {
      res.status(400).json({ error: "code and state are required" });
      return;
    }

    const cookieNonce = getNonceCookie(req);
    const { nonce: stateNonce } = sdk.decodeOAuthState(state);

    if (!cookieNonce || !stateNonce || cookieNonce !== stateNonce) {
      console.warn("[OAuth] State nonce mismatch — possible login CSRF attempt");
      res.status(400).json({ error: "Invalid OAuth state" });
      return;
    }

    res.clearCookie(NONCE_COOKIE, { path: "/" });

    try {
      const tokenResponse = await sdk.exchangeCodeForToken(code, state);
      const userInfo = await sdk.getUserInfo(tokenResponse.accessToken);

      if (!userInfo.openId) {
        res.status(400).json({ error: "openId missing from user info" });
        return;
      }

      if (!userInfo.email) {
        // The PostgreSQL identity layer requires a unique email; reject loudly
        // rather than silently failing to persist the user record.
        res.status(400).json({ error: "email missing from user info" });
        return;
      }

      const user = await upsertPgUserFromAuth({
        openId: userInfo.openId,
        email: userInfo.email,
        name: userInfo.name || null,
        loginMethod: userInfo.loginMethod ?? userInfo.platform ?? null,
      });

      if (user?.email) {
        const clientIp = (req.headers["x-forwarded-for"] as string)?.split(",")[0] || req.socket.remoteAddress;
        sendLoginEmail(user.email, user.name || "User", new Date(), clientIp).catch((err) => {
          console.error("[Email] Failed to send login notification:", err);
        });
      }

      // Create a server-side session record so the token can be revoked on
      // logout or incident response — identical to the password-login path.
      const pgSessionToken = nanoid(48);
      await createPgSession({
        userId: user.id,
        token: pgSessionToken,
        expiresAt: new Date(Date.now() + ONE_YEAR_MS),
      });

      const jwt = await sdk.createPasswordSessionJwt({
        openId: userInfo.openId,
        name: userInfo.name || "",
        pgSessionToken,
        expiresInMs: ONE_YEAR_MS,
      });

      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, jwt, { ...cookieOptions, maxAge: ONE_YEAR_MS });

      res.redirect(302, "/");
    } catch (error) {
      console.error("[OAuth] Callback failed", error);
      res.status(500).json({ error: "OAuth callback failed" });
    }
  });
}
