---
name: Manus storage static assets
description: Static brand assets referenced via the /manus-storage/ proxy break without Forge credentials; prefer local public assets
---

Manus-exported apps reference uploaded assets via `/manus-storage/<key>`, served by a storage proxy that presigns from the Forge backend. Without `forgeApiUrl`/`forgeApiKey` configured, every such request returns 500 ("Storage proxy not configured"), showing broken images.

**Why:** The header logo (`/manus-storage/nexor-logo_*.png`) 500'd and rendered broken on the live site because Forge creds were never set. The same brand logo already existed locally as a PWA icon.

**How to apply:** For static brand assets (logos, icons) that ship with the app, copy them into `client/public/` and reference by local path (e.g. `/nexor-logo.png`) instead of the storage proxy. Reserve `/manus-storage/` for genuinely dynamic user uploads, and only then configure Forge credentials.
