---
name: OAuth env var naming
description: Two different env vars cover OAuth — OAUTH_SERVER_URL (backend API) vs VITE_OAUTH_PORTAL_URL (user-facing portal redirect URL)
---

`OAUTH_SERVER_URL` = the Manus backend API base (https://api.manus.im) — set as a Replit secret, used by sdk.ts for token exchange.
`VITE_OAUTH_PORTAL_URL` = the user-facing portal where users sign in — NOT set as a secret; oauth.ts now falls back to OAUTH_SERVER_URL.

**Why:** The initiate route builds the redirect URL the user visits. If the portal and API share the same host (Manus), OAUTH_SERVER_URL works as a fallback.

**How to apply:** If a dedicated portal URL is needed, add VITE_OAUTH_PORTAL_URL as a secret. For now the fallback to OAUTH_SERVER_URL is in place.
