---
name: wallet address display reset
description: Any Dashboard UI that shows wallet-derived receiving addresses must reset its reveal flag on every wallet-state transition, or it leaks stale addresses from a prior wallet.
---

# Receiving-address UI must reset on wallet transitions

In `client/src/pages/Dashboard.tsx`, the unlocked wallet's derived `addresses`
array is the single source of truth and is kept in sync with the active wallet
(repopulated on create/import/unlock, cleared on lock/delete). Any feature that
*reveals* a subset of those addresses (e.g. the "Activate" tab's ETH/BSC list)
should compute from the live `addresses` array (via `useMemo`) and gate display
behind a boolean flag that is reset to `false` in **all** wallet transitions:
create, import, unlock, lock, and delete.

**Why:** A naive implementation that copies the derived addresses into a separate
state array (or leaves a "revealed" flag set) keeps showing the *previous*
wallet's receiving addresses after the user switches wallets while the Dashboard
stays mounted. Displaying a stale receiving address in a wallet app can cause
funds to be sent to a wallet the user no longer controls — a real loss risk, not
a cosmetic bug. Architect review flagged exactly this on the first pass.

**How to apply:** When adding any address-displaying surface to the Dashboard,
derive from `addresses` (don't snapshot it) and add a `setXxx(false)` reset to
each of `handleCreateWallet`, `handleImportWallet`, `handleUnlock`,
`handleLock`, and `handleDeleteWallet`.
