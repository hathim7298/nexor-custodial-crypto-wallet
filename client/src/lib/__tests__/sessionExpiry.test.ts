import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCClientError } from "@trpc/client";
import { UNAUTHED_ERR_MSG } from "@shared/const";
import { createSessionExpiry, RUNTIME_USER_KEY } from "../sessionExpiry";
import type { SessionExpiryDeps } from "../sessionExpiry";

// A minimal in-memory storage stub matching the slice of the Storage API used
// by sessionExpiry (getItem/removeItem).
function makeStorage(initial?: Record<string, string>) {
  const map = new Map<string, string>(Object.entries(initial ?? {}));
  return {
    getItem: vi.fn((key: string) => map.get(key) ?? null),
    removeItem: vi.fn((key: string) => {
      map.delete(key);
    }),
    _map: map,
  };
}

const unauthorizedError = () => new TRPCClientError(UNAUTHED_ERR_MSG);

type Harness = {
  logout: ReturnType<typeof vi.fn>;
  getMe: ReturnType<typeof vi.fn>;
  redirect: ReturnType<typeof vi.fn>;
  storage: ReturnType<typeof makeStorage>;
};

function setup(overrides?: Partial<SessionExpiryDeps>, harness?: Partial<Harness>) {
  const logout = harness?.logout ?? vi.fn().mockResolvedValue(undefined);
  const getMe = harness?.getMe ?? vi.fn().mockResolvedValue(null);
  const redirect = harness?.redirect ?? vi.fn();
  const storage = harness?.storage ?? makeStorage();

  const deps: SessionExpiryDeps = {
    logout,
    getMe,
    storage,
    redirect,
    getPathname: () => "/dashboard",
    isDocumentHidden: () => false,
    ...overrides,
  };

  const session = createSessionExpiry(deps);
  return { session, logout, getMe, redirect, storage };
}

describe("sessionExpiry", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("handleUnauthorized → auto-logout", () => {
    it("triggers a single logout + redirect to /login?expired=1 on an UNAUTHORIZED tRPC error", async () => {
      const { session, logout, redirect } = setup();

      session.handleUnauthorized(unauthorizedError());
      // Let the async logout/redirect chain settle.
      await vi.waitFor(() => expect(redirect).toHaveBeenCalled());

      expect(logout).toHaveBeenCalledTimes(1);
      expect(redirect).toHaveBeenCalledTimes(1);
      expect(redirect).toHaveBeenCalledWith("/login?expired=1");
    });

    it("does not fire for non-tRPC errors or unrelated tRPC error messages", async () => {
      const { session, logout, redirect } = setup();

      session.handleUnauthorized(new Error(UNAUTHED_ERR_MSG));
      session.handleUnauthorized(new TRPCClientError("some other error"));
      session.handleUnauthorized("not an error at all");

      // Give any erroneously-scheduled async work a chance to run.
      await Promise.resolve();
      expect(logout).not.toHaveBeenCalled();
      expect(redirect).not.toHaveBeenCalled();
    });

    it("only logs out + redirects once when several requests fail at the same time", async () => {
      const { session, logout, redirect } = setup();

      // Simulate three in-flight requests all failing with UNAUTHORIZED.
      session.handleUnauthorized(unauthorizedError());
      session.handleUnauthorized(unauthorizedError());
      session.handleUnauthorized(unauthorizedError());

      await vi.waitFor(() => expect(redirect).toHaveBeenCalled());

      expect(logout).toHaveBeenCalledTimes(1);
      expect(redirect).toHaveBeenCalledTimes(1);
    });

    it("clears the cached user from storage during expiry", async () => {
      const storage = makeStorage({
        [RUNTIME_USER_KEY]: JSON.stringify({ loginMethod: "password" }),
      });
      const { session, redirect } = setup(undefined, { storage });

      session.handleUnauthorized(unauthorizedError());
      await vi.waitFor(() => expect(redirect).toHaveBeenCalled());

      expect(storage.removeItem).toHaveBeenCalledWith(RUNTIME_USER_KEY);
    });

    it("routes OAuth users back into the OAuth flow via method=oauth", async () => {
      const storage = makeStorage({
        [RUNTIME_USER_KEY]: JSON.stringify({ loginMethod: "manus" }),
      });
      const { session, redirect } = setup(undefined, { storage });

      session.handleUnauthorized(unauthorizedError());
      await vi.waitFor(() => expect(redirect).toHaveBeenCalled());

      expect(redirect).toHaveBeenCalledWith("/login?expired=1&method=oauth");
    });

    it("does not add method=oauth for password users", async () => {
      const storage = makeStorage({
        [RUNTIME_USER_KEY]: JSON.stringify({ loginMethod: "password" }),
      });
      const { session, redirect } = setup(undefined, { storage });

      session.handleUnauthorized(unauthorizedError());
      await vi.waitFor(() => expect(redirect).toHaveBeenCalled());

      expect(redirect).toHaveBeenCalledWith("/login?expired=1");
    });

    it("still logs out but does not redirect when already on /login", async () => {
      const { session, logout, redirect } = setup({ getPathname: () => "/login" });

      session.handleUnauthorized(unauthorizedError());
      await vi.waitFor(() => expect(logout).toHaveBeenCalled());

      expect(logout).toHaveBeenCalledTimes(1);
      expect(redirect).not.toHaveBeenCalled();
    });

    it("redirects even when the logout request itself fails", async () => {
      const logout = vi.fn().mockRejectedValue(new Error("network down"));
      const { session, redirect } = setup(undefined, { logout });

      session.handleUnauthorized(unauthorizedError());
      await vi.waitFor(() => expect(redirect).toHaveBeenCalled());

      expect(redirect).toHaveBeenCalledWith("/login?expired=1");
    });
  });

  describe("checkSessionOnFocus → proactive on-focus check", () => {
    it("does not ping auth.me or redirect for visitors who were never authenticated", async () => {
      // Empty storage → wasAuthenticated() is false.
      const { session, getMe, redirect } = setup();

      await session.checkSessionOnFocus();

      expect(getMe).not.toHaveBeenCalled();
      expect(redirect).not.toHaveBeenCalled();
    });

    it("pings auth.me and triggers expiry when a previously-authed session is gone", async () => {
      const storage = makeStorage({
        [RUNTIME_USER_KEY]: JSON.stringify({ loginMethod: "password" }),
      });
      const getMe = vi.fn().mockResolvedValue(null);
      const { session, redirect } = setup(undefined, { storage, getMe });

      await session.checkSessionOnFocus();
      await vi.waitFor(() => expect(redirect).toHaveBeenCalled());

      expect(getMe).toHaveBeenCalledTimes(1);
      expect(redirect).toHaveBeenCalledWith("/login?expired=1");
    });

    it("does not redirect when auth.me still returns a user", async () => {
      const storage = makeStorage({
        [RUNTIME_USER_KEY]: JSON.stringify({ loginMethod: "password" }),
      });
      const getMe = vi.fn().mockResolvedValue({ id: "u1" });
      const { session, redirect } = setup(undefined, { storage, getMe });

      await session.checkSessionOnFocus();

      expect(getMe).toHaveBeenCalledTimes(1);
      expect(redirect).not.toHaveBeenCalled();
    });

    it("skips the check entirely while the document is hidden", async () => {
      const storage = makeStorage({
        [RUNTIME_USER_KEY]: JSON.stringify({ loginMethod: "password" }),
      });
      const getMe = vi.fn().mockResolvedValue(null);
      const { session, redirect } = setup(
        { isDocumentHidden: () => true },
        { storage, getMe },
      );

      await session.checkSessionOnFocus();

      expect(getMe).not.toHaveBeenCalled();
      expect(redirect).not.toHaveBeenCalled();
    });

    it("treats an UNAUTHORIZED error from auth.me as an expiry", async () => {
      const storage = makeStorage({
        [RUNTIME_USER_KEY]: JSON.stringify({ loginMethod: "password" }),
      });
      const getMe = vi.fn().mockRejectedValue(unauthorizedError());
      const { session, logout, redirect } = setup(undefined, { storage, getMe });

      await session.checkSessionOnFocus();
      await vi.waitFor(() => expect(redirect).toHaveBeenCalled());

      expect(logout).toHaveBeenCalledTimes(1);
      expect(redirect).toHaveBeenCalledWith("/login?expired=1");
    });
  });
});
