# Threat Model

## Project Overview

Nexor Wallet is a TypeScript application with a React + Vite client, an Express + tRPC server, and a hybrid persistence/auth stack. The primary account, invite, balance, KYC, compliance, notification, and trading records are handled through the legacy MySQL-style Drizzle layer in `server/db.ts` / `drizzle/schema.ts`, while password-auth credentials and revocable password sessions live in PostgreSQL via `server/pgDb.ts`. Users authenticate through a Manus OAuth flow or through the invite-gated password setup/login flow, manage account/KYC/compliance state on the server, and create an encrypted multi-chain wallet in the client. The client-side wallet and the server-side account/trading system are separate but share the same user-facing product and trust assumptions.

Production assumptions for scans in this repository:
- Only production-reachable behavior matters; mockup/dev sandbox behavior is out of scope unless code shows it is reachable in production.
- Replit handles TLS for deployed apps.
- When deployed publicly, the backend and frontend are internet-reachable; private/password deployments reduce public exposure.
- Mobile Capacitor shells are production clients, not dev-only.

## Assets

- **User sessions and identities** — OAuth authorization codes, session cookies, openId values, and user role assignments. Compromise allows account spoofing or privilege abuse.
- **Wallet secrets** — encrypted mnemonic material, wallet passwords, and derived private-key capability on the client. Compromise allows irreversible theft of crypto assets.
- **Server-side balances and trade records** — wallet balances, balance transaction history, trade history, compliance flags, and KYC state. Tampering here directly affects financial integrity.
- **PII and compliance data** — names, emails, phone numbers, addresses, ID numbers, KYC status, and tax/compliance status. Exposure creates regulatory and privacy impact.
- **Application secrets** — `JWT_SECRET`, database connection string, Forge API credentials, and OAuth configuration. Weak handling can collapse authentication or storage trust boundaries.
- **Push notification tokens and broadcast notices** — device tokens tied to user accounts plus shared notification state. Abuse can disable delivery or suppress user-visible alerts.

## Trust Boundaries

- **Browser/mobile client to server API** — the client is untrusted. All account state, authorization, pricing, and financial operations must be enforced server-side.
- **Server to OAuth provider** — the app exchanges authorization codes for tokens and imports identity from an external auth service. Callback integrity and session issuance are critical.
- **Server to database** — the server has direct write access to balances, trades, KYC records, notification state, and user roles. Broken validation or non-atomic updates can corrupt financial state.
- **Client local storage/device storage** — wallet ciphertext and any unlock material stored on-device must be protected against same-origin script access and misleading security claims.
- **Authenticated user to admin boundary** — admin procedures manage invites, balances, KYC review, compliance, and notifications. Role enforcement must remain server-side.
- **Server to Forge/storage services** — server-side credentials can retrieve objects and invoke platform APIs. Public proxy routes must not expose sensitive objects beyond intended audiences.

## Scan Anchors

- Production entry points: `server/_core/index.ts`, `server/routers.ts`, `server/_core/oauth.ts`, `client/src/main.tsx`, `client/src/App.tsx`.
- Highest-risk areas: session handling in `server/_core/sdk.ts` and `server/_core/oauth.ts`; password/invite onboarding in `auth.setupAccount`, `auth.loginWithPassword`, `server/db.ts`, `server/pgDb.ts`, and `drizzle/schema.ts`; financial state changes in `server/db.ts` and trading/admin mutations in `server/routers.ts`; wallet secret handling in `client/src/lib/wallet.ts`, `client/src/lib/biometrics.ts`, and dashboard/settings pages.
- Public surfaces: `/api/oauth/callback`, public tRPC auth/setup procedures, public marketing/legal pages.
- Authenticated surfaces: balance, trading, notifications, compliance, KYC, push-token registration and deactivation.
- Admin surfaces: invite management, balance adjustment, KYC review, compliance blocking, notification broadcast.
- Usually ignore unless production reachability is shown: tests, docs/guides, `.local/`, `client/public/__manus__/debug-collector.js`, one-off showcase/demo components, and helper modules that are not imported into registered production routes.

## Threat Categories

### Spoofing

The primary spoofing risk is account/session impersonation around OAuth, invite-based password setup, and locally-signed session cookies. The application must bind OAuth callbacks to a server-generated state value, reject unsolicited callbacks, require a strong non-empty signing secret before issuing or accepting session JWTs, ensure password setup cannot claim an existing user's email without proof of control, and ensure every protected request is authenticated with a session created by this deployment.

### Tampering

Users can trigger server-side balance changes through trading flows, while admins can directly credit or debit balances. The system must preserve financial integrity with atomic balance updates and transactional trade execution so concurrent requests cannot create, destroy, or double-spend funds. Invite issuance and consumption must also remain atomic so a single invite cannot be overspent through concurrency. The server must compute or validate executable markets itself: clients must not be allowed to choose arbitrary prices, unsupported pairs, or self-referential trades that mint internal balances.

### Information Disclosure

The most sensitive data in this project is the wallet unlock material on the client and the KYC/compliance data on the server. The application must never store wallet passwords or equivalent decryption secrets in JavaScript-readable storage when presenting them as device-protected, and API responses must remain scoped to the authenticated user or admin role. Push-device identifiers should also be treated as user-scoped state because cross-account mutation can suppress or redirect security-relevant notifications.

### Denial of Service

Public and authenticated routes rely on external services and database access. The application must keep expensive or state-changing paths bounded so a user cannot degrade availability through unbounded auth attempts, callback abuse, or repeated balance mutations. This is secondary to spoofing/tampering risk in the current repo but still relevant for auth and trading surfaces.

### Elevation of Privilege

The main privilege-escalation risks are forged sessions, broken admin/user separation, invite/password flows that can attach credentials to another user's email, and abuse of server-side financial mutation paths. Admin operations must require server-verified admin identity, and no fallback or misconfiguration path should allow a regular user to mint a privileged or arbitrary session. Compliance restrictions must also be enforced server-side on every sensitive financial action, not just reflected in the UI or on a single endpoint.