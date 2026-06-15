---
name: tRPC ctx has no session token
description: TrpcContext exposes only req/res/user — the current session token is not directly available; implications for session-scoped mutations.
---

# tRPC context does not expose the current session token

`TrpcContext` (server/_core/context.ts) is `{ req, res, user }`. `user` is an
`AuthenticatedUser` derived fresh from the DB-backed session inside
`sdk.authenticateRequest`. The **current** PG session token (the `sessions.token`
row) is **not** placed on `ctx`; it lives only inside the signed session cookie
(a JWT that embeds the PG session token, decoded by the sdk).

**Why this matters:** any logic that needs to act on *the current session
specifically* — e.g. "revoke all other sessions but keep this device logged in" —
cannot just read a token off `ctx`. You'd have to re-parse/verify the cookie the
same way the sdk does.

**How to apply:** for a self-service password change we deliberately revoke
**all** sessions for the user (`deletePgSessionsForUser`) and force a full
re-login everywhere (client redirects to `/login`), rather than trying to
preserve the current session. This is the simplest *and* most secure option and
sidesteps needing the current token. If you ever need to preserve the current
session, plan to decode the cookie — don't expect a token on `ctx`.
