// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

// LoginPage pulls in tRPC hooks, the sonner toaster, and the OAuth redirect
// helper. None of those are relevant to the session-expired banner, so we stub
// them out to keep the render free of network/provider requirements.
vi.mock("@/lib/trpc", () => ({
  trpc: {
    auth: {
      loginWithPassword: { useMutation: () => ({ mutateAsync: vi.fn() }) },
      verify2FA: { useMutation: () => ({ mutateAsync: vi.fn() }) },
    },
  },
}));

vi.mock("sonner", () => ({
  toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/const", () => ({
  redirectToLogin: vi.fn(),
}));

vi.mock("wouter", () => ({
  useLocation: () => ["/login", vi.fn()],
}));

import LoginPage from "../LoginPage";

const BANNER_TEXT = "Your session expired. Please sign in again to continue.";

function setSearch(search: string) {
  window.history.replaceState({}, "", `/login${search}`);
}

describe("LoginPage session-expired banner", () => {
  beforeEach(() => {
    setSearch("");
  });

  afterEach(() => {
    cleanup();
  });

  it("shows the session-expired banner when ?expired=1 is present", () => {
    setSearch("?expired=1");
    render(<LoginPage />);
    expect(screen.getByText(BANNER_TEXT)).toBeTruthy();
  });

  it("does not show the banner on a normal visit (no expired param)", () => {
    setSearch("");
    render(<LoginPage />);
    expect(screen.queryByText(BANNER_TEXT)).toBeNull();
  });

  it("offers the OAuth re-login button when method=oauth, hiding the password form", () => {
    setSearch("?expired=1&method=oauth");
    render(<LoginPage />);

    expect(screen.getByText(BANNER_TEXT)).toBeTruthy();
    expect(screen.getByRole("button", { name: /continue to sign in/i })).toBeTruthy();
    // The password form's Sign In submit button should not be rendered.
    expect(screen.queryByRole("button", { name: /^sign in$/i })).toBeNull();
  });

  it("shows the password form (not the OAuth button) when method is absent", () => {
    setSearch("?expired=1");
    render(<LoginPage />);

    expect(screen.getByText(BANNER_TEXT)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /continue to sign in/i })).toBeNull();
  });
});
