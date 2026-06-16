---
name: atomic ledger mutations
description: Why simulated-ledger balance changes must be atomic at the SQL level, and the USDC consolidation design.
---

# Atomic balance mutations

Balances live in `wallet_balances` as a **string/varchar decimal quantity** per
`(user_id, chain_id)` (unique index `idx_wallet_balances_user_chain`). Any code
that changes a balance must mutate it atomically in SQL, never read-modify-write
in JS.

- **Credit:** `INSERT ... ON CONFLICT (user_id, chain_id) DO UPDATE SET balance = (wallet_balances.balance::numeric + ${amount}::numeric)::text`.
- **Clear / set:** `SELECT ... FOR UPDATE` the row inside a transaction, then write, then record the audit row in `balance_transactions`.

**Why:** the old pattern `parseFloat(existing.balance) + parseFloat(amount)` then
`UPDATE` is a lost-update race — two concurrent credits both read the same prior
value and one overwrites the other. Architect flagged this as a financial-integrity
FAIL during the USDC-deposit feature. The same race also bit a "Clear balance"
button that debited a *client-supplied* amount: a credit landing between UI-read
and debit left a residual. Fixed with a server-side atomic `clearBalance`.

**How to apply:** every new balance-changing path (admin credits, clears, trade
execution). NOTE: the pre-existing generic `addBalance` / `debitBalance` in
`server/pgDb.ts` are STILL non-atomic read-modify-write — known debt, not yet
converted. Don't copy their pattern.

# USDC-equivalent deposit design

Admin can record a USDC deposit for a user with a source network (eth/bsc) + a
status (pending/approved). Approved credits the wallet exactly once — at approval
time, inside a transaction; `approveUsdcDeposit` conditionally flips only a row
still `status='pending'` so concurrent approvals can't double-credit.

**Key decision:** all approved USDC consolidates into ONE `wallet_balances` row
`chainId="usdc"`, `symbol="USDC"` regardless of source network (avoids duplicate
React keys / per-chain USDC rows). Network is preserved only on the
`usdc_deposits` record and in the ledger note. USDC is priced client-side via
CoinGecko `usd-coin` matched by lowercase symbol, so the synthetic `"usdc"`
chainId needs no entry in `chainRegistry.ts`.

Money-string inputs are validated with a strict positive-decimal regex
(`/^\d+(\.\d+)?$/` + `Number(v) > 0`, capped at 64 chars), NOT `parseFloat`
(which accepts `"1abc"`/`"Infinity"`).
