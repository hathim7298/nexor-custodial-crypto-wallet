import "./polyfills";
import { trpc } from "@/lib/trpc";
import { createSessionExpiry } from "@/lib/sessionExpiry";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink } from "@trpc/client";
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

// The session cookie is httpOnly, so it can only be cleared server-side, hence
// the logout/me round-trips below. See client/src/lib/sessionExpiry.ts.
const sessionExpiry = createSessionExpiry({
  logout: () => trpcClient.auth.logout.mutate(),
  getMe: () => trpcClient.auth.me.query(),
});

queryClient.getQueryCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.query.state.error;
    sessionExpiry.handleUnauthorized(error);
    console.error("[API Query Error]", error);
  }
});

queryClient.getMutationCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.mutation.state.error;
    sessionExpiry.handleUnauthorized(error);
    console.error("[API Mutation Error]", error);
  }
});

// Proactively detect sessions that expired while the tab was backgrounded.
if (typeof window !== "undefined") {
  window.addEventListener("focus", () => void sessionExpiry.checkSessionOnFocus());
  document.addEventListener("visibilitychange", () => void sessionExpiry.checkSessionOnFocus());
}

createRoot(document.getElementById("root")!).render(
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </trpc.Provider>
);
