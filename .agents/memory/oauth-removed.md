---
name: Manus OAuth fully removed — password-only auth
description: OAuth was intentionally removed; auth is email/password only and session JWTs bind to a hardcoded APP_ID.
---

# Manus OAuth fully removed (password-only auth)

Manus OAuth was deleted entirely — server `_core/oauth.ts`, client
`redirectToOAuth` / `ManusDialog`, the `/api/oauth/*` routes, and the
`VITE_APP_ID` / `VITE_OAUTH_PORTAL_URL` / `OAUTH_SERVER_URL` env vars all gone.
`auth.loginWithPassword` (email/password) is the only login method.

**Why:** OAuth was broken in production — the deployed redirect_uri domain was
never allow-listed by the external Manus/Meta project, so it only ever dumped
users on an error page. Password auth is the sole working method.

**How to apply:**
- Do NOT reintroduce OAuth scaffolding or auto-route guards into an OAuth flow;
  guards must land on `/login`.
- Session JWTs bind to `APP_ID`, now a hardcoded constant in `shared/const.ts`
  (it used to come from `VITE_APP_ID`). Changing that string invalidates every
  existing session (forces re-login); the one-time env→constant invalidation was
  accepted.
- `authenticateRequest` fails closed: a validly-signed JWT with no backing
  Postgres session/user is rejected.
