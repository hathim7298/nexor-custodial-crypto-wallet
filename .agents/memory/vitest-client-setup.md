---
name: vitest client test setup
description: How client (React/DOM) tests run under the otherwise server-only vitest config.
---

# Vitest client test setup

The vitest config defaults to `environment: "node"` and its `include` glob historically only covered `server/**`, so client test files were written but never executed.

To run client tests:
- Add the test dir to `include` in `vitest.config.ts` (scoped per dir, e.g. `client/src/lib/**`, `client/src/pages/**`).
- `esbuild: { jsx: "automatic" }` must be set, otherwise JSX-using tests fail with `React is not defined`.
- DOM tests opt into jsdom per-file with a `// @vitest-environment jsdom` docblock (keeps node default for server tests). Requires devDeps jsdom + @testing-library/react.
- Tests use plain `.toBeTruthy()/.toBeNull()` (jest-dom matchers not wired via setupFiles).

**Why:** the suite is mixed node+browser; a single global environment can't serve both.

**How to apply:** when adding client tests, mirror this pattern; do NOT blanket-widen `include` to all of `client/**` — `client/src/components/__tests__` contains pre-existing broken/never-run tests (a JSX file with a `.ts` extension; a stale assertion) that will turn the suite red. Server tests also fail offline (they hit the dead mysql2 layer, ECONNREFUSED 3306).
