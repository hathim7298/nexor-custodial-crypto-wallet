export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";

// Sends an unauthenticated user to the email/password login page. Manus OAuth
// has been removed, so the password form is the only sign-in entry point and
// every auth guard routes here.
export const redirectToLogin = (returnPath?: string): void => {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams();
  if (returnPath) params.set("returnPath", returnPath);
  const qs = params.toString();
  window.location.href = `/login${qs ? `?${qs}` : ""}`;
};
