import { TRPCClientError } from "@trpc/client";
import { UNAUTHED_ERR_MSG } from "@shared/const";

// Key used by useAuth to cache the currently signed-in user. We read it to tell
// whether a now-empty session means "expired mid-visit" vs "never logged in".
export const RUNTIME_USER_KEY = "manus-runtime-user-info";

type StoredUser = { loginMethod?: string | null };

export interface SessionExpiryDeps {
  // The session cookie is httpOnly, so it can only be cleared server-side.
  // auth.logout clears the cookie and revokes the underlying session record.
  logout: () => Promise<unknown>;
  // Pings the server for the current user; resolves to null when unauthenticated.
  getMe: () => Promise<unknown>;
  storage?: Pick<Storage, "getItem" | "removeItem">;
  getPathname?: () => string;
  redirect?: (url: string) => void;
  isDocumentHidden?: () => boolean;
}

export interface SessionExpiry {
  handleSessionExpired: () => Promise<void>;
  handleUnauthorized: (error: unknown) => void;
  checkSessionOnFocus: () => Promise<void>;
}

export function createSessionExpiry(deps: SessionExpiryDeps): SessionExpiry {
  const storage =
    deps.storage ??
    (typeof localStorage !== "undefined" ? localStorage : undefined);
  const getPathname =
    deps.getPathname ??
    (() => (typeof window !== "undefined" ? window.location.pathname : ""));
  const redirect =
    deps.redirect ??
    ((url: string) => {
      if (typeof window !== "undefined") window.location.href = url;
    });
  const isDocumentHidden =
    deps.isDocumentHidden ??
    (() =>
      typeof document !== "undefined" &&
      document.visibilityState === "hidden");

  // Ensures the logout + redirect only runs once even if multiple in-flight
  // requests fail with an auth error at the same time.
  let sessionExpiryInProgress = false;
  let sessionCheckInFlight = false;

  // Reads the cached user object (if any) saved by useAuth. Returns null when
  // the visitor was never authenticated or the stored value can't be parsed.
  const getStoredUser = (): StoredUser | null => {
    try {
      const raw = storage?.getItem(RUNTIME_USER_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as StoredUser;
    } catch {
      return null;
    }
  };

  const wasAuthenticated = (): boolean => getStoredUser() != null;

  // Password logins set loginMethod to "password"; OAuth logins set it to the
  // provider platform (or null). Anything that isn't "password" is treated as
  // OAuth so we can route those users back into the OAuth flow on expiry.
  const usedOAuthLogin = (user: StoredUser | null): boolean =>
    user != null && user.loginMethod !== "password";

  const handleSessionExpired = async (): Promise<void> => {
    if (sessionExpiryInProgress) return;
    sessionExpiryInProgress = true;

    // Capture the original login method before we clear local state so we can
    // route OAuth users back into the OAuth flow instead of a password form.
    const oauthUser = usedOAuthLogin(getStoredUser());

    try {
      await deps.logout();
    } catch {
      // Best-effort: redirect regardless so the user is never stuck on a
      // half-authenticated screen.
    }

    try {
      storage?.removeItem(RUNTIME_USER_KEY);
    } catch {
      // ignore storage errors
    }

    // Already on the login page — nothing to redirect to.
    if (getPathname() === "/login") {
      sessionExpiryInProgress = false;
      return;
    }

    const params = new URLSearchParams({ expired: "1" });
    if (oauthUser) params.set("method", "oauth");
    redirect(`/login?${params}`);
  };

  const handleUnauthorized = (error: unknown): void => {
    if (!(error instanceof TRPCClientError)) return;
    if (error.message !== UNAUTHED_ERR_MSG) return;

    void handleSessionExpired();
  };

  // Proactively detect sessions that expired while the tab was backgrounded.
  // When the tab regains focus, ping auth.me; if the user was previously
  // authenticated but the session is now gone, treat it as an expiry. We skip
  // this for visitors who were never authenticated so public pages aren't
  // disrupted.
  const checkSessionOnFocus = async (): Promise<void> => {
    if (isDocumentHidden()) return;
    if (sessionExpiryInProgress || sessionCheckInFlight) return;
    if (!wasAuthenticated()) return;

    sessionCheckInFlight = true;
    try {
      const user = await deps.getMe();
      if (!user) {
        await handleSessionExpired();
      }
    } catch (error) {
      handleUnauthorized(error);
    } finally {
      sessionCheckInFlight = false;
    }
  };

  return { handleSessionExpired, handleUnauthorized, checkSessionOnFocus };
}
