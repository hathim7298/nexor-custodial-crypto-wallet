import "./polyfills";
import { trpc } from "@/lib/trpc";
import { UNAUTHED_ERR_MSG } from '@shared/const';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink, TRPCClientError } from "@trpc/client";
import { createRoot } from "react-dom/client";
import superjson from "superjson";
import App from "./App";
import "./index.css";

const queryClient = new QueryClient();

const trpcClient = trpc.createClient({
  links: [
    httpBatchLink({
      url: "/api/trpc",
      transformer: superjson,
      fetch(input, init) {
        return globalThis.fetch(input, {
          ...(init ?? {}),
          credentials: "include",
        });
      },
    }),
  ],
});

// Key used by useAuth to cache the currently signed-in user. We read it to tell
// whether a now-empty session means "expired mid-visit" vs "never logged in".
const RUNTIME_USER_KEY = "manus-runtime-user-info";

// Ensures the logout + redirect only runs once even if multiple in-flight
// requests fail with an auth error at the same time.
let sessionExpiryInProgress = false;

const wasAuthenticated = (): boolean => {
  try {
    const raw = localStorage.getItem(RUNTIME_USER_KEY);
    if (!raw) return false;
    return JSON.parse(raw) != null;
  } catch {
    return false;
  }
};

// The session cookie is httpOnly, so it can only be cleared server-side.
// auth.logout clears the cookie and revokes the underlying session record.
const handleSessionExpired = async () => {
  if (sessionExpiryInProgress) return;
  if (typeof window === "undefined") return;
  sessionExpiryInProgress = true;

  try {
    await trpcClient.auth.logout.mutate();
  } catch {
    // Best-effort: redirect regardless so the user is never stuck on a
    // half-authenticated screen.
  }

  try {
    localStorage.removeItem(RUNTIME_USER_KEY);
  } catch {
    // ignore storage errors
  }

  // Already on the login page — nothing to redirect to.
  if (window.location.pathname === "/login") {
    sessionExpiryInProgress = false;
    return;
  }

  window.location.href = "/login?expired=1";
};

const handleUnauthorized = (error: unknown) => {
  if (!(error instanceof TRPCClientError)) return;
  if (typeof window === "undefined") return;
  if (error.message !== UNAUTHED_ERR_MSG) return;

  void handleSessionExpired();
};

queryClient.getQueryCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.query.state.error;
    handleUnauthorized(error);
    console.error("[API Query Error]", error);
  }
});

queryClient.getMutationCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.mutation.state.error;
    handleUnauthorized(error);
    console.error("[API Mutation Error]", error);
  }
});

// Proactively detect sessions that expired while the tab was backgrounded.
// When the tab regains focus, ping auth.me; if the user was previously
// authenticated but the session is now gone, treat it as an expiry. We skip
// this for visitors who were never authenticated so public pages aren't
// disrupted.
let sessionCheckInFlight = false;

const checkSessionOnFocus = async () => {
  if (typeof document !== "undefined" && document.visibilityState === "hidden") {
    return;
  }
  if (sessionExpiryInProgress || sessionCheckInFlight) return;
  if (!wasAuthenticated()) return;

  sessionCheckInFlight = true;
  try {
    const user = await trpcClient.auth.me.query();
    if (!user) {
      await handleSessionExpired();
    }
  } catch (error) {
    handleUnauthorized(error);
  } finally {
    sessionCheckInFlight = false;
  }
};

if (typeof window !== "undefined") {
  window.addEventListener("focus", () => void checkSessionOnFocus());
  document.addEventListener("visibilitychange", () => void checkSessionOnFocus());
}

createRoot(document.getElementById("root")!).render(
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </trpc.Provider>
);
