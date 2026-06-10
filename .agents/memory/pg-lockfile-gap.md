---
name: pg lockfile gap
description: pg and other packages added post-lockfile-regeneration are missing from node_modules until pnpm install is re-run
---

When packages are added to package.json AFTER a major lockfile regeneration event, they may not be included in pnpm-lock.yaml. The symptom is ERR_MODULE_NOT_FOUND at server startup in the deployed environment.

**Why:** pnpm uses the lockfile to install; if the lockfile doesn't have the new package, pnpm install is a no-op for it.

**How to apply:** After any dependency audit or lockfile regeneration, verify that all dependencies from package.json appear in pnpm-lock.yaml. Run `pnpm install` to sync.
