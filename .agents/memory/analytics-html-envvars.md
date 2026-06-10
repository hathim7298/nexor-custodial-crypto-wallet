---
name: analytics HTML env vars
description: Leaving %VITE_*% tokens in index.html for undefined env vars causes Express URIError and browser MIME errors
---

`client/index.html` had `<script defer src="%VITE_ANALYTICS_ENDPOINT%/umami">`. When `VITE_ANALYTICS_ENDPOINT` is not defined, Vite leaves the literal `%VITE_ANALYTICS_ENDPOINT%` in the built HTML (dev) or replaces with empty string (prod). In dev Express gets a URIError trying to decode the malformed URL param.

**Why:** Remove optional analytics/tracking script tags entirely when env vars are not provisioned rather than leaving placeholder stubs in HTML.

**How to apply:** Either guard with an env var check in vite.config.ts or delete the script tag if analytics is not configured.
