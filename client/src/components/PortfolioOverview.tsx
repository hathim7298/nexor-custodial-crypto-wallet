import { useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  LineChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Loader2,
  PieChart as PieIcon,
  Info,
  AlertTriangle,
} from "lucide-react";
import { getChainById } from "@/lib/chainRegistry";
import { buildPriceMap, usdValue } from "@/lib/valuation";

// Fallback palette for assets whose chain has no registered brand color.
const PIE_FALLBACK_COLORS = [
  "#00d9ff",
  "#a855f7",
  "#22c55e",
  "#f59e0b",
  "#ef4444",
  "#3b82f6",
  "#ec4899",
  "#14b8a6",
];

const fmtUsd = (v: number, max = 2) =>
  `$${v.toLocaleString(undefined, { maximumFractionDigits: max })}`;

export default function PortfolioOverview() {
  const balancesQuery = trpc.balance.myBalances.useQuery();
  const transactionsQuery = trpc.balance.myTransactions.useQuery();
  // Live market prices are the ONLY honest way to express native-token balances
  // in USD. Refetch periodically so the valuation stays current.
  const marketsQuery = trpc.market.topCoins.useQuery(undefined, {
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  const balances = balancesQuery.data || [];
  const transactions = transactionsQuery.data || [];

  const priceMap = useMemo(
    () => buildPriceMap(marketsQuery.data || []),
    [marketsQuery.data]
  );
  const pricesReady = priceMap.size > 0;

  // Split holdings into those we can value at a real live price and those we
  // cannot. We never invent a price: unpriced assets are reported by quantity
  // only and are excluded from every USD figure.
  const { pricedAssets, unpricedAssets, totalValue } = useMemo(() => {
    const priced: {
      symbol: string;
      chainId: string;
      quantity: number;
      value: number;
      color?: string;
    }[] = [];
    const unpriced: { symbol: string; quantity: number }[] = [];
    let total = 0;
    for (const b of balances) {
      const quantity = parseFloat(b.balance) || 0;
      if (quantity <= 0) continue;
      const value = usdValue(b.symbol, quantity, priceMap);
      if (value === undefined) {
        unpriced.push({ symbol: b.symbol, quantity });
      } else {
        priced.push({
          symbol: b.symbol,
          chainId: b.chainId,
          quantity,
          value,
          color: getChainById(b.chainId)?.color,
        });
        total += value;
      }
    }
    priced.sort((a, b) => b.value - a.value);
    return { pricedAssets: priced, unpricedAssets: unpriced, totalValue: total };
  }, [balances, priceMap]);

  // Account value over time. We replay the balance ledger to reconstruct the
  // QUANTITY of each asset held at every recorded event, then value those
  // holdings at today's live prices. Because every balance mutation (deposits,
  // withdrawals, and trades) writes a transaction row, the final point equals
  // the current holdings — so the series ends exactly at the headline value
  // with no anchoring fudge. It reflects how holdings changed over time valued
  // at current prices; it does NOT claim to reproduce past market prices.
  const valueSeries = useMemo(() => {
    if (!pricesReady || transactions.length === 0) {
      return [] as { t: number; label: string; value: number }[];
    }
    const sorted = [...transactions].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    const qtyBySymbol = new Map<string, number>();
    const series: { t: number; label: string; value: number }[] = [];
    for (const tx of sorted) {
      const amt = parseFloat(tx.amount) || 0;
      const key = tx.symbol;
      const prev = qtyBySymbol.get(key) || 0;
      qtyBySymbol.set(key, prev + (tx.type === "credit" ? amt : -amt));

      let value = 0;
      for (const [sym, qty] of qtyBySymbol) {
        const v = usdValue(sym, qty, priceMap);
        if (v !== undefined) value += v;
      }
      const t = new Date(tx.createdAt).getTime();
      series.push({
        t,
        label: new Date(t).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        }),
        value,
      });
    }
    return series;
  }, [transactions, priceMap, pricesReady]);

  const periodChange = useMemo(() => {
    if (valueSeries.length < 2) return null;
    const first = valueSeries[0].value;
    const last = valueSeries[valueSeries.length - 1].value;
    if (first === 0) return null;
    return ((last - first) / Math.abs(first)) * 100;
  }, [valueSeries]);

  const isPositive = (periodChange ?? 0) >= 0;
  const isLoading =
    balancesQuery.isLoading ||
    transactionsQuery.isLoading ||
    marketsQuery.isLoading;
  const hasHoldings = pricedAssets.length > 0 || unpricedAssets.length > 0;

  if (isLoading) {
    return (
      <Card className="bg-gradient-to-br from-card/80 to-card/40 backdrop-blur border-border/30">
        <CardContent className="p-8 flex items-center justify-center min-h-[300px]">
          <Loader2 className="w-6 h-6 animate-spin text-neon-cyan" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Main Portfolio Card */}
      <Card className="bg-gradient-to-br from-neon-cyan/10 via-neon-purple/5 to-card/40 backdrop-blur border-border/50 overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 right-0 w-40 h-40 bg-neon-cyan/5 rounded-full blur-3xl" />
          <div className="absolute bottom-0 left-0 w-40 h-40 bg-neon-purple/5 rounded-full blur-3xl" />
        </div>
        <CardContent className="p-8 relative z-10">
          <div className="flex items-start justify-between mb-8">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-neon-cyan to-neon-purple flex items-center justify-center">
                  <Wallet className="w-5 h-5 text-white" />
                </div>
                <p className="text-sm font-medium text-muted-foreground">
                  Total Account Value
                </p>
              </div>
              {pricesReady ? (
                <>
                  <h2 className="text-4xl font-bold gradient-text">
                    {fmtUsd(totalValue)}
                  </h2>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Valued at live market prices
                    {unpricedAssets.length > 0
                      ? ` · excludes ${unpricedAssets.length} asset${
                          unpricedAssets.length > 1 ? "s" : ""
                        } with no live price`
                      : ""}
                  </p>
                </>
              ) : (
                <>
                  <h2 className="text-4xl font-bold text-muted-foreground">—</h2>
                  <p className="flex items-center gap-1.5 text-[11px] text-amber-400 mt-1">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    Live prices unavailable right now — can't value your
                    portfolio.
                  </p>
                </>
              )}
            </div>
            {periodChange !== null && (
              <Badge
                variant={isPositive ? "default" : "destructive"}
                className={`flex items-center gap-1 px-3 py-1 ${
                  isPositive
                    ? "bg-neon-green/20 text-neon-green border-neon-green/30"
                    : "bg-red-500/20 text-red-400 border-red-500/30"
                }`}
              >
                {isPositive ? (
                  <TrendingUp className="w-3 h-3" />
                ) : (
                  <TrendingDown className="w-3 h-3" />
                )}
                {Math.abs(periodChange).toFixed(2)}%
              </Badge>
            )}
          </div>

          {/* Account value over time (ledger-derived, valued at live prices) */}
          {valueSeries.length >= 2 ? (
            <>
              <div className="flex items-center gap-1.5 mb-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Account Value Over Time
                </p>
              </div>
              <div className="h-48 -mx-2">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={valueSeries}>
                    <defs>
                      <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#00d9ff" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#00d9ff" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey="label"
                      stroke="#666"
                      style={{ fontSize: "12px" }}
                      tick={{ fill: "#999" }}
                      minTickGap={24}
                    />
                    <YAxis
                      stroke="#666"
                      style={{ fontSize: "12px" }}
                      tick={{ fill: "#999" }}
                      domain={["auto", "auto"]}
                      width={70}
                      tickFormatter={(v: number) => fmtUsd(v, 0)}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "rgba(10, 10, 15, 0.95)",
                        border: "1px solid rgba(0, 217, 255, 0.3)",
                        borderRadius: "8px",
                      }}
                      labelStyle={{ color: "#00d9ff" }}
                      formatter={(value: any) => [fmtUsd(Number(value)), "Value"]}
                    />
                    <Line
                      type="monotone"
                      dataKey="value"
                      stroke="#00d9ff"
                      strokeWidth={2}
                      dot={false}
                      fillOpacity={1}
                      fill="url(#colorValue)"
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="flex items-start gap-1.5 text-[11px] text-muted-foreground mt-3">
                <Info className="w-3 h-3 mt-0.5 shrink-0" />
                Shows the assets you held at each point, valued at today's live
                prices. It reflects deposits, withdrawals, and trades — not past
                market price movements.
              </p>
            </>
          ) : (
            <div className="h-32 flex flex-col items-center justify-center gap-2 bg-secondary/20 rounded-lg border border-border/20">
              <p className="text-sm font-medium text-foreground">
                {pricesReady ? "Not enough history yet" : "Chart unavailable"}
              </p>
              <p className="text-xs text-muted-foreground text-center max-w-sm">
                {pricesReady
                  ? "Your account value chart appears once you have at least two recorded balance changes."
                  : "Live market prices are needed to plot your account value and aren't available right now."}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Allocation + Asset Breakdown */}
      {pricedAssets.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Allocation pie */}
          <Card className="bg-card/60 backdrop-blur border-border/30">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <PieIcon className="w-4 h-4 text-neon-cyan" />
                Allocation
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pricedAssets}
                      dataKey="value"
                      nameKey="symbol"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={95}
                      paddingAngle={2}
                    >
                      {pricedAssets.map((a, i) => (
                        <Cell
                          key={a.symbol}
                          fill={
                            a.color ||
                            PIE_FALLBACK_COLORS[i % PIE_FALLBACK_COLORS.length]
                          }
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "rgba(10, 10, 15, 0.95)",
                        border: "1px solid rgba(0, 217, 255, 0.3)",
                        borderRadius: "8px",
                      }}
                      formatter={(value: any, name: any) => [
                        `${fmtUsd(Number(value))} (${
                          totalValue > 0
                            ? ((Number(value) / totalValue) * 100).toFixed(1)
                            : "0"
                        }%)`,
                        name,
                      ]}
                    />
                    <Legend
                      formatter={(value: any) => (
                        <span className="text-xs text-muted-foreground">
                          {value}
                        </span>
                      )}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Asset Breakdown */}
          <Card className="bg-card/60 backdrop-blur border-border/30">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-neon-cyan" />
                Asset Breakdown
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                {pricedAssets.map((asset, i) => {
                  const percentage =
                    totalValue > 0 ? (asset.value / totalValue) * 100 : 0;
                  return (
                    <div
                      key={asset.symbol}
                      className="group relative overflow-hidden rounded-lg bg-gradient-to-br from-secondary/50 to-secondary/20 border border-border/30 p-4 hover:border-neon-cyan/50 transition-all duration-300"
                    >
                      <div className="absolute inset-0 bg-gradient-to-br from-neon-cyan/0 to-neon-cyan/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                      <div className="relative z-10">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-sm font-semibold text-foreground">
                            {asset.symbol}
                          </p>
                          <Badge variant="secondary" className="text-xs">
                            {percentage.toFixed(1)}%
                          </Badge>
                        </div>
                        <p className="text-xs text-foreground/90 mb-0.5">
                          {fmtUsd(asset.value)}
                        </p>
                        <p className="text-[11px] text-muted-foreground mb-3">
                          {asset.quantity.toLocaleString(undefined, {
                            maximumFractionDigits: 8,
                          })}{" "}
                          {asset.symbol}
                        </p>
                        <div className="w-full h-1.5 bg-secondary/50 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-neon-cyan to-neon-purple rounded-full transition-all duration-500"
                            style={{
                              width: `${Math.max(0, Math.min(100, percentage))}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {unpricedAssets.length > 0 && (
                <div className="mt-4 pt-4 border-t border-border/30">
                  <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground mb-2">
                    <AlertTriangle className="w-3 h-3 shrink-0 text-amber-400" />
                    No live price available — shown by quantity, excluded from
                    USD totals
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {unpricedAssets.map((a) => (
                      <Badge
                        key={a.symbol}
                        variant="outline"
                        className="text-xs font-normal"
                      >
                        {a.quantity.toLocaleString(undefined, {
                          maximumFractionDigits: 8,
                        })}{" "}
                        {a.symbol}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : hasHoldings && !pricesReady ? (
        <Card className="bg-card/60 backdrop-blur border-border/30">
          <CardContent className="p-8 flex flex-col items-center justify-center gap-3">
            <AlertTriangle className="w-8 h-8 text-amber-400" />
            <div className="text-center">
              <p className="text-sm font-medium text-foreground">
                Live prices unavailable
              </p>
              <p className="text-xs text-muted-foreground">
                We can't show your allocation until live market prices load.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : hasHoldings && unpricedAssets.length > 0 ? (
        <Card className="bg-card/60 backdrop-blur border-border/30">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-amber-400" />
              Your Holdings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground mb-3">
              <AlertTriangle className="w-3 h-3 shrink-0 text-amber-400" />
              No live market price is available for these assets, so they can't
              be valued in USD.
            </p>
            <div className="flex flex-wrap gap-2">
              {unpricedAssets.map((a) => (
                <Badge key={a.symbol} variant="outline" className="text-xs">
                  {a.quantity.toLocaleString(undefined, {
                    maximumFractionDigits: 8,
                  })}{" "}
                  {a.symbol}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="bg-card/60 backdrop-blur border-border/30">
          <CardContent className="p-8 flex flex-col items-center justify-center gap-3">
            <Wallet className="w-8 h-8 text-muted-foreground" />
            <div className="text-center">
              <p className="text-sm font-medium text-foreground">No Assets Yet</p>
              <p className="text-xs text-muted-foreground">
                Contact admin to fund your wallet and start trading
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
