---
name: Balance denomination is native token quantity, not USD
description: wallet_balances/balance_transactions store native token amounts (quote=USDT), so any USD figure must convert via live prices and exclude unpriced assets.
---

`wallet_balances.balance` and `balance_transactions.amount` are NATIVE TOKEN
QUANTITIES, not pre-converted USD. Trades credit the base asset in its native
unit (e.g. 0.01 BTC) and debit the quote in USDT; admin credit/debit use
whatever symbol+amount is given. So balances are MIXED units across symbols.

**Why:** Summing balances/transactions across symbols and prefixing `$`
(total account value, allocation %, account-value-over-time, credit/debit
totals) is dishonest — it adds BTC quantity to USDT amount and calls it dollars.
A code review failed the "honest financial data" constraint for exactly this.

**How to apply:** To show any USD figure, convert each holding as
`quantity × live price` using `market.topCoins` (lowercase-symbol → current_price;
USDT/USDC ≈ $1 via tether/usd-coin). Use the shared helpers in
`client/src/lib/valuation.ts` (`buildPriceMap`, `usdValue`). Never assume a price
you don't have: `usdValue` returns `undefined` for unpriced symbols — surface
those by quantity and EXCLUDE them from USD totals, with a visible caption. When
no live prices are loaded, show "—"/an unavailable state, not a fabricated `$`.
For a value-over-time series, replay the ledger to cumulative per-symbol quantity
and value each point at current prices; because every balance mutation writes a
transaction row, the endpoint naturally equals the live headline (no anchoring).
