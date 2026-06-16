---
name: typecheck baseline is clean
description: The repo's tsc type-check passes on baseline; the old LoginPage requires2FA error was resolved.
---

`npm run check` (`tsc --noEmit`) passes cleanly on the baseline. The previously
tracked pre-existing error in `client/src/pages/LoginPage.tsx`
(`Property 'requires2FA' does not exist on type '{ success: boolean; }'`, from a
half-wired 2FA login flow) is no longer present.

**Why:** Vite dev uses esbuild (no type-check), so the app runs even when `tsc`
would complain — type errors only surface when you run `npm run check` or task
validation. Worth knowing so a green app doesn't lull you into skipping `tsc`.

**How to apply:** If `npm run check` reports an error, suspect your own change
first — the baseline is clean, so a new red is almost certainly yours, not
inherited tech debt.
