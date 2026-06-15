# Threat Model

## Project Overview

Nexor Wallet is a TypeScript application with a React + Vite client, an Express + tRPC server, and a PostgreSQL database accessed through Drizzle in `server/pgDb.ts`. The server handles account creation, email/password authentication, invite management, balances, trading, KYC/compliance state, notifications, and admin operations. The client separately creates and unlocks a non-custodial multi-chain wallet by encrypting the mnemonic in browser storage.

Production assumptions for scans in this repository:
- Only production-reachable behavior matters; mockup/dev sandbox behavior is out of scope unless code shows it is reachable in production.
- Replit handles TLS for deployed apps.
- This deployment is public, so the backend and frontend are internet-reachable.
- Mobile Capacitor shells are production clients, not dev-only.
- Unwired helpers and demo-only components should be ignored unless they are imported into registered production routes.

## Assets

- **User identities and sessions** — session cookies, openId values, password-session records, and role assignments. Compromise allows account spoofing or privilege abuse.
- **Wallet secrets** — encrypted mnemonic material in browser storage, wallet passwords, and derived private-key capability on the client. Compromise allows irreversible theft of crypto assets.
- **Financial state** — balances, balance transaction history, trade history, compliance flags, tax status, and KYC status stored server-side. Tampering directly affects financial integrity.
- **PII and compliance data** — names, emails, phone numbers, addresses, ID numbers, KYC submissions, and compliance/tax data. Exposure creates privacy and regulatory impact.
- **Application secrets** — `JWT_SECRET`, `DATABASE_URL`, and Forge API credentials. Weak handling can collapse authentication and storage trust boundaries.
- **User-authored content and notifications** — posts, push tokens, notification state, and broadcast notices. Exposure or cross-account mutation can leak data or suppress security-relevant alerts.

## Trust Boundaries

- **Browser/mobile client to server API** — the client is untrusted. All account state, authorization, pricing, and financial operations must be enforced server-side.
- **Server to PostgreSQL** — the server has direct write access to users, sessions, invites, balances, trades, KYC/compliance state, notifications, and posts. Broken validation or non-atomic updates can corrupt financial and identity state.
- **Client local storage/device storage** — the encrypted wallet vault and any cached runtime user metadata live on the device. Wallet protection depends on the effective strength of the local password and on avoiding same-origin script access.
- **Authenticated user to admin boundary** — admin procedures manage invites, balances, KYC review, compliance, and notifications. Role enforcement must remain server-side.
- **Server to Forge/storage services** — server-side credentials can proxy object storage and invoke platform APIs. Public proxy routes must not expose sensitive objects beyond intended audiences.

## Scan Anchors

- Production entry points: `server/_core/index.ts`, `server/routers.ts`, `client/src/main.tsx`, `client/src/App.tsx`.
- Highest-risk areas: session handling in `server/_core/sdk.ts` and `server/_core/cookies.ts`; password/invite onboarding in `auth.loginWithPassword`, `auth.setupAccount`, `server/authUtils.ts`, and `server/pgDb.ts`; financial/admin mutations in `server/routers.ts` and `server/pgDb.ts`; wallet secret handling in `client/src/lib/wallet.ts`, `client/src/lib/biometrics.ts`, and dashboard/settings flows.
- Public surfaces: `/api/trpc`, `/manus-storage/*`, public tRPC auth/setup procedures, invite validation, and any public content routes such as `posts.list`.
- Authenticated surfaces: balances, trading, notifications, compliance, KYC, push-token registration/deactivation, and wallet-adjacent UI state reachable after login.
- Admin surfaces: invite management, balance adjustment, KYC review, compliance blocking, notification broadcast, and admin reporting routes.
- Mobile-native secret exposure checks: Capacitor shell files in `android/app/src/main/java/com/nexor/wallet/MainActivity.java`, `android/app/src/main/AndroidManifest.xml`, and `ios/App/App/AppDelegate.swift` matter whenever the WebView can reveal mnemonic or unlocked wallet material.
- Usually ignore unless production reachability is shown: tests, docs/guides, `.local/`, `client/public/__manus__/debug-collector.js`, showcase/demo components, and helper modules not imported into production routes.
- Do not repropose pure trust-claim or availability mismatches unless they create a concrete exploit path such as unauthorized access, theft, privilege escalation, or material data exposure.

## Threat Categories

### Spoofing

The primary spoofing risks are account/session impersonation around password login and long-lived signed session cookies. The application must require a strong non-empty signing secret before issuing or accepting session JWTs, bind every session JWT to this app's identifier, reject stateless/legacy tokens that have no backing database session, and ensure every protected request is authenticated with a session created by this deployment.

### Tampering

Users can trigger server-side balance changes through trading flows, while admins can directly credit or debit balances. The system must preserve financial integrity with atomic balance updates and transactional trade execution so concurrent requests cannot create, destroy, or double-spend funds. Invite issuance and consumption must remain atomic so a single invite cannot be overspent through concurrency. The server must compute or validate executable markets itself: clients must not be allowed to choose arbitrary prices, unsupported pairs, or self-referential trades that mint internal balances.

### Information Disclosure

The most sensitive data in this project is the wallet unlock material on the client and the account/KYC/compliance data on the server. The application must never expose user-scoped data through public routes, must keep `auth.me` and similar responses scoped to the authenticated user or admin role, and must treat posts, notification state, and push-device identifiers as user-scoped data unless a route is intentionally public.

### Denial of Service

Public and authenticated routes rely on database access and external services. The application must keep expensive or state-changing paths bounded so an attacker cannot degrade availability through unbounded password attempts, oversized bodies, or repeated financial mutations. This is secondary to spoofing/tampering risk but remains relevant for public auth and API surfaces.

### Elevation of Privilege

The main privilege-escalation risks are forged sessions, broken admin/user separation, invite/password flows that can be abused to attach credentials to another user's identity, and misuse of server-side financial mutation paths. Admin operations must require server-verified admin identity, and no fallback or misconfiguration path should allow a regular user to mint a privileged or arbitrary session. Compliance restrictions must be enforced server-side on every sensitive financial action, not only in the UI.

### Information Disclosure (Mobile Device Layer)

Because this project ships as Capacitor mobile apps and can reveal the wallet mnemonic in-app, the native shells must also protect against device-local disclosure. The application must avoid exposing seed phrases or unlocked wallet views through screenshots, screen recordings, or app-switcher snapshots on iOS and Android whenever sensitive wallet screens are visible.