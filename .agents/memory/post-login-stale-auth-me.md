---
name: post-login redirect to OAuth (stale auth.me)
description: Why password login must full-reload, not client-side navigate, or users bounce to the broken OAuth page.
---

# Post-login navigation must full-reload (stale auth.me)

After `auth.loginWithPassword` succeeds it sets the session cookie and returns
only `{success:true}` — it does NOT return the user and the client does NOT
invalidate the `auth.me` query. The dashboard guard redirects any
unauthenticated view via `redirectToLogin()`, which starts the Manus OAuth flow
— and that flow is broken in production (redirect_uri domain
`nexorwallet.replit.app` is not allow-listed by the external Manus/Meta
project), so the user lands on a Meta/Manus error page instead of the app.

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
