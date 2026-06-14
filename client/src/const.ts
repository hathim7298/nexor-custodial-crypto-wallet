export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";

// Sends an unauthenticated user to the email/password login page.
//
// The Manus OAuth flow is currently NOT usable in production (its redirect URI
// is not allow-listed by the provider), so every auth guard must route users to
// the working password form rather than the broken OAuth page. Use
// `redirectToOAuth()` only for the explicit "continue with your original
// provider" action the user opts into on the login screen.
export const redirectToLogin = (returnPath?: string): void => {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams();
  if (returnPath) params.set("returnPath", returnPath);
  const qs = params.toString();
  window.location.href = `/login${qs ? `?${qs}` : ""}`;
};

// Starts the Manus OAuth sign-in flow. Only invoke this from an explicit user
// action (see LoginPage's "continue to sign in" button); guards should use
// `redirectToLogin()` so users are never dropped onto the broken OAuth page.
export const redirectToOAuth = async (returnPath?: string): Promise<void> => {
  const params = new URLSearchParams();
  if (returnPath) params.set("returnPath", returnPath);
  const res = await fetch(`/api/oauth/initiate?${params}`, { credentials: "include" });
  if (!res.ok) throw new Error("Failed to initiate login");
  const { url } = await res.json();
  window.location.href = url;
};
