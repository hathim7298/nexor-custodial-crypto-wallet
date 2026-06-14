---
name: post-login navigation must full-reload (stale auth.me)
description: Why password login must full-reload, not client-side navigate, or guards bounce the user back to /login.
---

# Post-login navigation must full-reload (stale auth.me)

After `auth.loginWithPassword` succeeds it sets the session cookie and returns
only `{success:true}` — it does NOT return the user and the client does NOT
invalidate the `auth.me` query.

**The rule:** after password login (and 2FA), navigate with a FULL page load
(`window.location.assign("/dashboard")`), never wouter's client-side
`navigate()`. Every protected-page auth guard redirects an unauthenticated view
via `redirectToLogin()` (a synchronous client-side redirect to `/login`).

**Why:** client-side navigation keeps the cached "unauthenticated" `auth.me`
result. `useAuth().loading` only reflects `isLoading` (first fetch), not the
background refetch (`isFetching`), so the dashboard guard sees
`!loading && !isAuthenticated` and fires `redirectToLogin()` before the refetch
completes. A full reload re-runs `auth.me` from scratch with the new cookie
(isLoading=true → guard waits).

**Watch out:** the invited-signup path (`setupAccount` without the owner
branch) also navigates to `/dashboard` but does NOT set a session cookie, so
invited users would bounce the same way — a latent issue if that path is ever
exercised.
