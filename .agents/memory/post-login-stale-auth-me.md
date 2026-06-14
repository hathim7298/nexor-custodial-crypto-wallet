---
name: post-login redirect to OAuth (stale auth.me)
description: Why password login must full-reload, not client-side navigate, or users bounce to the broken OAuth page.
---

# Post-login navigation must full-reload (stale auth.me)

After `auth.loginWithPassword` succeeds it sets the session cookie and returns
only `{success:true}` — it does NOT return the user and the client does NOT
invalidate the `auth.me` query.

**Decision (guard redirect target):** every protected-page auth guard
(`useAuth`, `Dashboard`, `DashboardLayout`, `Settings`) redirects an
unauthenticated view via `redirectToLogin()`. In `client/src/const.ts`,
`redirectToLogin(returnPath?)` does a SYNCHRONOUS client-side redirect to the
working `/login` password page — it must NEVER start the Manus OAuth flow. The
old OAuth-initiate behavior lives in a separate `redirectToOAuth(returnPath?)`
used ONLY by the explicit "continue with your original provider" button in
`LoginPage`. **Why:** Manus OAuth is broken in production (redirect_uri domain
`nexorwallet.replit.app` is not allow-listed by the external Manus/Meta
project), so any guard that auto-routes to OAuth dumps users on a Meta/Manus
error page. Password auth is the only working method, so guards must land on
`/login`.

**The rule:** after password login (and 2FA), navigate with a FULL page load
(`window.location.assign("/dashboard")`), never wouter's client-side
`navigate()`.

**Why:** client-side navigation keeps the cached "unauthenticated" `auth.me`
result. `useAuth().loading` only reflects `isLoading` (first fetch), not the
background refetch (`isFetching`), so the dashboard guard sees
`!loading && !isAuthenticated` and fires `redirectToLogin()` before the refetch
completes. A full reload re-runs `auth.me` from scratch with the new cookie
(isLoading=true → guard waits). This mirrors the OAuth callback flow, which
already full-reloads.

**Watch out:** the invited-signup path (`setupAccount` without the owner
branch) also navigates to `/dashboard` but does NOT set a session cookie, so
invited users would bounce the same way — a latent issue if that path is ever
exercised.
