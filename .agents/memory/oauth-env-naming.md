---
name: Manus OAuth host split
description: Manus-exported apps use two different hosts — an RPC API host and a user-facing sign-in portal host — that must not be conflated
---

Manus-built/exported apps talk to TWO distinct Manus hosts, and conflating them breaks login:

- **RPC backend API** (`OAUTH_SERVER_URL`, e.g. `https://api.manus.im`) — Connect-RPC endpoints for token exchange and user info (`/webdev.v1.WebDevAuthPublicService/...`). NOT a web page; `GET /app-auth` here returns 404.
- **User-facing sign-in portal** (`VITE_OAUTH_PORTAL_URL`, e.g. `https://manus.im`) — the Next.js web app the user is redirected to; `GET /app-auth?appId=...&type=signIn` returns a real sign-in page (200).

`VITE_APP_ID` is the public OAuth client/app id registered on the Manus platform; it appears in the login URL, is used as `clientId` in token exchange, and is bound into the session JWT (`appId` claim is validated on every request).

**Why:** A previous fix fell the portal URL back to the API host (`api.manus.im`); `/api/oauth/initiate` returned 200 but the generated login URL pointed at `api.manus.im/app-auth` which 404s, so login was silently broken end-to-end.

**How to apply:** Set `VITE_OAUTH_PORTAL_URL` to the portal host explicitly; never let it fall back to the RPC API host. To verify a portal candidate, curl `<host>/app-auth?appId=...&type=signIn` and confirm it returns a real sign-in page (200), and that a random path on the same host returns 404 (proving it isn't an SPA that 200s everything).
