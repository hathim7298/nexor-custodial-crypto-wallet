// Helpers for valuing native-token balances in USD using live market prices.
//
// Balances and balance-transactions in this app are stored as NATIVE TOKEN
// QUANTITIES (e.g. 0.01 BTC, 100 USDT), not pre-converted USD amounts. The only
// honest way to express a portfolio in dollars is therefore to multiply each
// quantity by a real, live market price. We never assume a price we don't have:
// assets with no matching live price are reported separately, never summed in.

export interface LivePriceCoin {
  symbol: string;
  current_price: number;
}

/**
 * Build a lowercase-symbol -> live USD price map from market coin data.
 * The input is expected to be ordered by market cap (as `market.topCoins` is),
 * so the first occurrence of a symbol wins on the rare chance of a collision.
 */
export function buildPriceMap(coins: LivePriceCoin[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const c of coins) {
    if (!c || typeof c.current_price !== "number") continue;
    const key = c.symbol.toLowerCase();
    if (!map.has(key)) map.set(key, c.current_price);
  }
  return map;
}

/** Live USD price for a symbol, or undefined when we have no live price. */
export function priceFor(
  symbol: string,
  priceMap: Map<string, number>
): number | undefined {
  return priceMap.get(symbol.toLowerCase());
}

/**
 * USD value of `quantity` of `symbol`, or undefined when no live price exists.
 * Returning undefined (rather than 0) keeps callers honest: an unpriced asset
 * must be surfaced separately, not silently treated as worthless or as USD.
 */
export function usdValue(
  symbol: string,
  quantity: number,
  priceMap: Map<string, number>
): number | undefined {
  const price = priceFor(symbol, priceMap);
  if (price === undefined) return undefined;
  return quantity * price;
}
