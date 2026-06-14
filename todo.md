# ChainVault - Project TODO

## Core Infrastructure
- [x] Dark crypto theme (background #0a0a0f, neon accents cyan/green/purple)
- [x] Database schema (users, invite_codes tables with all required fields)
- [x] Session-based authentication (email/password)
- [x] Chain registry module (12 chains with name, symbol, derivation path, RPC, explorer)

## Invite-Code System
- [x] invite_codes table: code, uses_left, expires_at, label, is_used, used_by, used_at
- [x] Public /invite page validates ?code= server-side before showing signup
- [x] invite.check tRPC endpoint (validates code server-side)
- [x] invite.validate tRPC endpoint (validates + throws on invalid)
- [x] admin.createInvite tRPC endpoint (generate codes)
- [x] admin.deactivateInvite tRPC endpoint (revoke codes)
- [x] admin.listInvites tRPC endpoint (list all codes)

## Admin Panel
- [x] /admin/invites page with code generation (configurable uses, expiry, label)
- [x] List all existing codes with status
- [x] Copy invite links functionality
- [x] Revoke/deactivate codes

## Client-Side Wallet (keys NEVER leave browser)
- [x] BIP39 mnemonic generation (12/24 words)
- [x] HD wallet derivation for 12 chains (BTC, ETH, BNB, MATIC, AVAX, ARB, OP, BASE, SOL, ATOM, LTC, TRX)
- [x] AES-256-GCM encryption with PBKDF2 (200k iterations) via Web Crypto API
- [x] Store encrypted mnemonic in localStorage
- [x] Create new wallet flow
- [x] Import existing wallet flow
- [x] Unlock saved wallet flow
- [x] View all 12 derived addresses
- [x] Receive funds via QR code display
- [x] Send funds (sign tx hex - prototype with local signing)
- [x] Seed phrase backup view

## Tax Compliance Gating
- [x] users table fields: tax_status, tax_amount, tax_custodial_address, tax_hash, compliance_status
- [x] Non-dismissible compliance modal (no Esc, no outside click, no close button)
- [x] Submit tx hash (regex ^0x[a-fA-F0-9]{64}$) flow
- [x] "Under Review" state display
- [x] compliance.withdraw returns FORBIDDEN COMPLIANCE_BLOCKED when blocked
- [x] Server-side state machine (409 CONFLICT on resubmit)

## Optional Integrations (graceful degradation)
- [x] Circle API for USDC custody
- [x] SendGrid for email
- [x] CoinMarketCap for USDC pricing
- [x] Etherscan for ETH tx lookup

## Admin Balance Management
- [x] wallet_balances table (userId, chainId, symbol, balance, updatedAt)
- [x] balance_transactions table (userId, chainId, amount, type: credit/debit, note, createdBy, createdAt)
- [x] Admin API: add balance to customer wallet
- [x] Admin API: list customer balances
- [x] Admin API: view balance transaction history
- [x] Customer dashboard: display balances per chain
- [x] Admin UI: select user, select chain, enter amount, add balance

## Real-Time Crypto Charts
- [x] Crypto market data API integration (CoinGecko free API)
- [x] Charts page showing top 15 coins with live prices
- [x] Individual coin price charts (7-day sparkline)
- [x] Price change indicators (24h % change)
- [x] Auto-refresh every 30 seconds
- [x] Coins: BTC, ETH, USDT, USDC, BNB, SOL, XRP, ADA, AVAX, DOGE, DOT, MATIC, ETC, LTC, TRX

## Fixes & Improvements
- [x] Add unique index for wallet_balances (userId, chainId) 
- [x] Render per-chain balances on customer dashboard using balance.myBalances

## KYC Onboarding
- [x] kyc_submissions table (userId, fullName, dob, country, idType, idNumber, status, submittedAt, reviewedAt)
- [x] KYC status field on users table (none/pending/approved/rejected)
- [x] Backend APIs: submit KYC, get KYC status, admin approve/reject
- [x] First-time login KYC form (mandatory, non-skippable)
- [x] KYC pending/approved/rejected status display
- [x] Admin KYC review page

## Trading Window
- [x] Trading interface on dashboard (buy/sell)
- [x] Select trading pair (coin + USDT)
- [x] Market price display from CoinGecko
- [x] Order form (amount, estimated total)
- [x] Trade execution against user balance
- [x] Trade history log

## Custom Notifications
- [x] notifications table (id, userId, title, message, type, isRead, createdAt)
- [x] Backend APIs: list notifications, mark as read, mark all read, admin send notification
- [x] Admin notification page: send to all users or specific user
- [x] Notification bell component in dashboard header with unread count badge
- [x] Notification dropdown with list of recent notifications
- [x] Auto-generated notifications for KYC status changes and trade executions
- [x] Read/unread state management

## Homepage Redesign & Footer
- [x] Enhanced hero section with animated gradient background
- [x] Supported chains showcase with logos/icons
- [x] Security features section with visual cards
- [x] How it works / step-by-step section
- [x] Stats/numbers section (chains, encryption, etc.)
- [x] Testimonials or trust indicators section
- [x] FAQ section
- [x] Comprehensive footer with links
- [x] Privacy Policy page
- [x] Terms of Service page
- [x] Contact/Support section in footer

## Rebrand to Nexor Wallet
- [x] Replace all "ChainVault" text references with "Nexor Wallet"
- [x] Add Nexor logo throughout the site (navbar, footer, dashboard)
- [x] Update page titles and meta

## Capacitor Mobile App Setup
- [x] Install Capacitor core and CLI
- [x] Create capacitor.config.ts with app ID com.nexor.wallet
- [x] Add Android platform
- [x] Add iOS platform
- [x] Configure webDir to point to Vite build output
- [x] Add mobile build scripts to package.json
- [x] Create build guide documentation

## Biometric Unlock
- [x] Install @capacitor/biometrics plugin
- [x] Create biometric auth utility module
- [x] Add biometric unlock option to wallet unlock flow
- [x] Settings toggle to enable/disable biometric unlock
- [x] Fallback to password when biometrics unavailable

## App Icons
- [x] Generate Android icons (mipmap-mdpi through mipmap-xxxhdpi)
- [x] Generate Android round icons
- [x] Generate Android adaptive icons (foreground + background)
- [x] Generate iOS icons (all required sizes for App Store)
- [x] Generate 512x512 Play Store icon
- [x] Generate 1024x1024 App Store icon

## Push Notifications (Firebase Cloud Messaging)
- [x] Install @capacitor/push-notifications plugin
- [x] Create push notification utility module
- [x] Register device token on login
- [x] Store device tokens in database (device_tokens table)
- [x] Backend API to send push notifications
- [x] Auto-push for trade confirmations
- [x] Auto-push for KYC status updates
- [x] Auto-push for admin broadcasts
- [x] Notification settings page for users to toggle categories

## Email Notifications
- [x] Email notification for login events with IP tracking
- [x] Email confirmation for trade execution (buy/sell)
- [x] Email notification for KYC approval
- [x] Email notification for KYC rejection with reason
- [x] Email alert for compliance blocks (wired to blockUser endpoint)
- [x] Branded email templates with Nexor Wallet styling
- [x] Admin endpoints to block/unblock users with email alerts

## Performance Optimizations
- [x] Lazy loading for Markets page charts with downsampling
- [x] Chart data downsampling to max 100 points
- [x] Loading skeleton for chart rendering

## Remaining Gaps & Refinements (Deferred)
- [ ] Auto-register device tokens on authenticated login/app startup (DEFERRED - optional mobile feature)
- [ ] Implement server-side FCM sender with real Firebase credentials (DEFERRED - optional mobile feature)
- [ ] Wire FCM push dispatch for trade confirmations (DEFERRED - optional mobile feature)
- [ ] Wire FCM push dispatch for KYC status changes (DEFERRED - optional mobile feature)
- [ ] Wire FCM push dispatch for admin broadcasts (DEFERRED - optional mobile feature)
- [ ] Add FCM setup guide and Firebase project configuration (DEFERRED - optional mobile feature)
- [ ] Test push notifications end-to-end on Android/iOS (DEFERRED - optional mobile feature)
- [x] SEO: Add structured data (JSON-LD) for crypto wallet schema
- [x] SEO: Add Open Graph meta tags for social sharing

## Invitee Dashboard Redesign
- [x] Create beautiful portfolio overview with total balance, 24h change, and asset breakdown
- [x] Build enhanced trading interface with improved UX and visual feedback
- [x] Add transaction history and analytics view
- [x] Create account settings and profile management page
- [x] Implement portfolio performance charts and analytics
- [x] Add quick action buttons and shortcuts
- [x] Optimize mobile responsiveness for dashboard


## Login & Authentication Enhancements
- [x] Create login page with email/password form
- [x] Implement strong password validation (min 12 chars, uppercase, lowercase, number, special char)
- [x] Add 2FA setup flow (TOTP via authenticator app)
- [x] Add 2FA verification page
- [x] Create two_factor_auth table for storing 2FA secrets
- [x] Add prominent Login button to homepage
- [x] Add prominent Request Invite button to homepage
- [x] Test login flow with 2FA (79 tests passing)


## Bug Fixes & Issues
- [x] Fix signup flow: Add password confirmation and 2FA QR code display after invite code validation
- [x] Create dedicated SignupPage component with multi-step form (invite code → password → 2FA setup)
- [x] Add backend endpoint for user registration with password and 2FA setup (setupAccount, verify2FASetup)
- [x] Display 2FA QR code and backup codes during signup (79 tests passing)


## Wallet Creation Modal (New Feature)
- [x] Create 5 new invite codes (DWSJLFADOZ, F2ZPAIOOLS, LCQD1273ZY, H1KA9BXT0C, ADHQ7WEKSC)
- [x] Create WalletCreationModal component with BSC and ETH address input
- [x] Add mandatory wallet creation popup to Dashboard on first login
- [x] Validate Ethereum address format (0x + 40 hex characters)
- [x] Display BSC address: 0x3a1e4faae01a8f79b496c68e5db7a37f2a691ed6
- [x] Display ETH address: 0x65edf14767deb8c9b8020fa45df6a62429e53457
- [x] Add copy-to-clipboard functionality for addresses
- [x] Multi-step form: intro → BSC → ETH → confirmation
- [x] Store completion flag in localStorage to prevent re-showing
- [x] All 79 tests passing
