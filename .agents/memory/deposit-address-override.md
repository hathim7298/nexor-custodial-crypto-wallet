---
name: deposit address override
description: Admin-assigned per-user/per-chain deposit addresses are a receive-only server override on an otherwise non-custodial wallet — disclosure + send rules.
---

# Deposit address override

Wallet addresses are normally **non-custodial**: derived client-side from the
user's seed and **not stored server-side**. The admin deposit-address override
(`pgDepositAddresses` / `admin.setDepositAddress` / `depositAddress.mine`) is the
**only** server-stored address layer, intended so an admin can point a user's
*receive* address for an EVM chain at an externally-controlled address.

**Rule:** an overridden address is **receive-only**. The wallet holds no private
key for it, so Send/sign must stay bound to the seed-derived chain id — never the
override. Every surface that displays an override (address cards, QR modal) MUST
disclose that it is "assigned by Nexor · not from your seed" and that funds
received there may not be spendable from this wallet.

**Why:** a deposit-address override silently redirects where a user's incoming
funds land. Without clear disclosure it looks identical to a self-custodied
address, and if Send ever used the override the user could try to spend funds the
wallet can't sign for. Overrides are EVM-only so the `^0x[a-fA-F0-9]{40}$`
format can be strictly validated (a wrong address means lost funds).

**How to apply:** when touching the Dashboard Activate/Addresses tabs, QR modal,
or any new receive surface, resolve `overrideMap` (chainId→address) and prefer
the override for display/Copy/QR while keeping Send on the derived id. Keep the
set/delete + audit write atomic (single DB transaction) since it is a
funds-redirection change.
