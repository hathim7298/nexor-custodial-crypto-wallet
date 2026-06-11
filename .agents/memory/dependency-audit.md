---
name: dependency-audit
description: Non-obvious gotchas when fixing osv-scanner dependency vulnerabilities in this repo
---

# Dependency audit gotchas

## osv-scanner fix version can be a deprecated npm "bad release"
The `fix.version` returned by `runDependencyAudit()` is the *minimum* fixed
version of an advisory, not a vetted release. It can point at a version npm has
since deprecated.
**Why:** lodash/lodash-es 4.18.0 was the listed fix, but npm marks 4.18.0 as
"Bad release. Please use 4.17.21/4.17.23 instead." Yet 4.17.23 does NOT satisfy
the advisories (they require >= 4.18.0), so it left 4 vulns. The clean answer
was 4.18.1 (not deprecated, and >= the 4.18.0 fix range).
**How to apply:** before pinning an override to a scanner-suggested version,
check `npm view <pkg>@<ver> deprecated`. If deprecated, look for the next patch
(`npm view <pkg> versions`) that is both undeprecated AND >= the fix floor, then
re-run the audit to confirm 0.

## pnpm toolchain is corepack-driven via the packageManager field
pnpm is NOT a Nix module here (`.replit` modules = postgresql-16, nodejs-20).
The pnpm that actually runs installs is whatever `packageManager` in
package.json says (corepack), independent of the `pnpm` devDependency.
**Why:** osv-scanner flagged the `pnpm` *devDependency* in node_modules. Bumping
that devDep silences the scanner but the executing pnpm stays at the
`packageManager` version (install log: "using pnpm vX"). Fixing the real
toolchain requires updating `packageManager` too.
**How to apply:** run `corepack use pnpm@<ver>` to write the field with the
canonical sha512 integrity hash, then `pnpm install` to confirm corepack can
fetch it in this environment (revert the field if it can't).
