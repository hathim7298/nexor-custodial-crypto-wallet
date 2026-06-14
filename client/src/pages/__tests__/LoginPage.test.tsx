// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

// LoginPage pulls in tRPC hooks and the sonner toaster. Neither is relevant to
// the session-expired banner, so we stub them out to keep the render free of
// network/provider requirements.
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

  it("always shows the email/password form on an expired visit (OAuth removed)", () => {
    setSearch("?expired=1");
    render(<LoginPage />);

    expect(screen.getByText(BANNER_TEXT)).toBeTruthy();
    // The password form's Sign In submit button is the only sign-in entry point.
    expect(screen.getByRole("button", { name: /^sign in$/i })).toBeTruthy();
  });
});
