---
name: OAuth redirectUri behind Replit proxy
description: Why the OAuth callback origin must be derived from x-forwarded-* headers, not req.protocol/Origin.
---

# OAuth callback origin behind Replit's proxy

When building the OAuth callback `redirectUri` in `/api/oauth/initiate`, do NOT
rely on `req.headers.origin ?? `${req.protocol}://${req.headers.host}``.

**Why:**
- Browsers usually OMIT the `Origin` header on a same-origin GET `fetch` (the
  client calls `/api/oauth/initiate` as a same-origin GET), so `req.headers.origin`
  is `undefined` in the real flow.
- Behind Replit's reverse proxy `req.protocol` is `http`, so the fallback produced
  an `http://<host>/api/oauth/callback` URL. That wrong scheme gets passed to the
  Manus portal and baked into the signed `state`, and it breaks the deployed
  sign-in (and is inconsistent with the `Secure` nonce cookie).
- A `curl` without an `Origin` header reproduces it; a real browser fetch hits the
  same path.

**How to apply:**
- Reconstruct the public origin from `x-forwarded-proto` / `x-forwarded-host`
  (take the first comma-separated value, trimmed), falling back to
  `req.protocol` / `req.headers.host`, and still prefer `req.headers.origin` when
  present. This is safe because the app is only publicly reachable through Replit's
  trusted proxy. If the topology ever changes (direct/non-proxied access), switch
  to a configured public-base-URL env or a strict host allowlist instead.
