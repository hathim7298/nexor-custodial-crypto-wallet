---
name: owner admin bootstrap
description: How the first admin is created on prod without OAuth, and why it is gated by a secret token.
---

# Owner admin bootstrap (first admin without OAuth)

Manus/Meta OAuth rejects all prod sign-ins (the redirect_uri allow-list is
external to Replit and only lists the dev domain), and prod started with zero
users — so there was no way to create the first admin. A one-time email+password
bootstrap was added to the public `auth.setupAccount` procedure.

## The gate (server-side; ALL required)
- `OWNER_BOOTSTRAP_TOKEN` env set (feature is OFF unless set) AND the submitted
  token matches it via constant-time compare.
- `OWNER_EMAIL` env set AND submitted email (trim+lowercase) equals it.
- No admin row exists yet. The path closes permanently after the first admin.

**Why a token, not just the email:** knowing the owner's email is not proof of
control. A financial app must not grant admin on a known-email gate (that is
broken access control — flagged by review). The high-entropy token is the proof
of authority; the email only selects which account becomes admin.

## How to apply / operate
- Owner visits `/signup?owner=1` (skips the invite step), pastes the token, sets
  email+password. The server bypasses the invite ONLY for the owner email;
  everyone else still needs a valid invite code.
- Email is stored canonical (lowercase); login matches the exact email, so
  always sign in with the lowercase email.
- **Remove `OWNER_BOOTSTRAP_TOKEN` (and optionally `OWNER_EMAIL`) after the admin
  exists.** The gate is already shut once an admin exists, but do not leave the
  token configured.
- `auth.setupAccount` is NOT rate-limited (only login is) — possible future
  hardening.
