---
name: typecheck pre-existing failure
description: The repo's tsc type-check is NOT clean on baseline; one pre-existing error is unrelated to most tasks.
---

As of June 2026, `npm run check` (`tsc --noEmit`) reports a pre-existing
error in `client/src/pages/LoginPage.tsx`: `Property 'requires2FA' does not
exist on type '{ success: boolean; }'`. It comes from a half-wired 2FA login
flow whose backend procedure return type lacks `requires2FA`.

**Why:** Vite dev uses esbuild (no type-check), so the app runs fine and this
error is easy to miss until you run `tsc` or task validation.

**How to apply:** When validating an unrelated change, don't attribute this
red to your work and don't "fix" it as scope creep — it predates the change.
Only address it if the task is actually about the 2FA/login flow (then fix the
auth procedure's return type, not just the client cast).
