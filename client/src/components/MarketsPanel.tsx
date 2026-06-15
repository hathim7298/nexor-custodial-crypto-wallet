import { useEffect, useMemo, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Loader2,
  Star,
  Bell,
  BellRing,
  Trash2,
  Plus,
  Info,
} from "lucide-react";
import { toast } from "sonner";
import LazyPriceChart from "@/components/LazyPriceChart";

interface Coin {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number;
  market_cap: number;
  total_volume: number;
  market_cap_rank?: number;
  price_change_percentage_24h?: number;
  price_change_percentage_1h_in_currency?: number;
  price_change_percentage_7d_in_currency?: number;
  sparkline_in_7d?: { price: number[] };
}

function formatNumber(num: number): string {
  if (num >= 1e12) return `$${(num / 1e12).toFixed(2)}T`;
  if (num >= 1e9) return `$${(num / 1e9).toFixed(2)}B`;
  if (num >= 1e6) return `$${(num / 1e6).toFixed(2)}M`;
  return `$${num.toLocaleString()}`;
}

function formatPrice(price: number): string {
  if (price >= 1000)
    return `$${price.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  if (price >= 1) return `$${price.toFixed(4)}`;
  return `$${price.toFixed(6)}`;
}

function PriceChange({ value }: { value: number }) {
  const isPositive = value >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-xs font-medium ${
        isPositive ? "text-neon-green" : "text-red-400"
      }`}
    >
      {isPositive ? (
        <TrendingUp className="w-3 h-3" />
      ) : (
        <TrendingDown className="w-3 h-3" />
      )}
      {Math.abs(value).toFixed(2)}%
    </span>
  );
}

export default function MarketsPanel() {
  const [selectedCoin, setSelectedCoin] = useState<string | null>(null);
  const [chartDays, setChartDays] = useState(7);

  // Alert creation form
  const [alertCoinId, setAlertCoinId] = useState("");
  const [alertPrice, setAlertPrice] = useState("");
  const [alertDirection, setAlertDirection] = useState<"above" | "below">("above");

  const utils = trpc.useUtils();
  const marketsQuery = trpc.market.topCoins.useQuery(undefined, {
    refetchInterval: 30000,
  });
  const watchlistQuery = trpc.watchlist.list.useQuery();
  const alertsQuery = trpc.alerts.list.useQuery();

  const historyQuery = trpc.market.coinHistory.useQuery(
    { coinId: selectedCoin || "", days: chartDays },
    { enabled: !!selectedCoin }
  );

  const addWatch = trpc.watchlist.add.useMutation();
  const removeWatch = trpc.watchlist.remove.useMutation();
  const createAlert = trpc.alerts.create.useMutation();
  const deleteAlert = trpc.alerts.delete.useMutation();
  const markTriggered = trpc.alerts.markTriggered.useMutation();

  const coins = (marketsQuery.data || []) as Coin[];
  const watchlist = watchlistQuery.data || [];
  const alerts = alertsQuery.data || [];

  const watchedIds = useMemo(
    () => new Set(watchlist.map((w) => w.coinId)),
    [watchlist]
  );

  const coinById = useMemo(() => {
    const m = new Map<string, Coin>();
    coins.forEach((c) => m.set(c.id, c));
    return m;
  }, [coins]);

  // Guard against firing the same alert repeatedly before the list refetches.
  const firedRef = useRef<Set<number>>(new Set());

  // Client-side alert evaluation. This only runs while this panel is mounted
  // and prices are refreshing — it is best-effort, not a background service.
  useEffect(() => {
    if (!coins.length || !alerts.length) return;
    for (const alert of alerts) {
      if (!alert.active || firedRef.current.has(alert.id)) continue;
      const coin = coinById.get(alert.coinId);
      if (!coin) continue;
      const target = parseFloat(alert.targetPrice);
      if (!Number.isFinite(target)) continue;
      const price = coin.current_price;
      const hit =
        alert.direction === "above" ? price >= target : price <= target;
      if (!hit) continue;
      firedRef.current.add(alert.id);
      toast.success(
        `${alert.symbol.toUpperCase()} is ${
          alert.direction
        } ${formatPrice(target)} — now ${formatPrice(price)}`,
        { duration: 8000, icon: "🔔" }
      );
      markTriggered.mutate(
        { id: alert.id },
        {
          onSuccess: () => utils.alerts.list.invalidate(),
          // If persisting the trigger fails, clear the in-memory guard so the
          // next price refresh can retry rather than silently dropping it.
          onError: () => firedRef.current.delete(alert.id),
        }
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coins, alerts, coinById]);

  function toggleWatch(coin: Coin) {
    if (watchedIds.has(coin.id)) {
      removeWatch.mutate(
        { coinId: coin.id },
        { onSuccess: () => utils.watchlist.list.invalidate() }
      );
    } else {
      addWatch.mutate(
        { coinId: coin.id, symbol: coin.symbol },
        {
          onSuccess: () => {
            utils.watchlist.list.invalidate();
            toast.success(`${coin.symbol.toUpperCase()} added to watchlist`);
          },
        }
      );
    }
  }

  function handleCreateAlert() {
    const coin = coinById.get(alertCoinId);
    const price = parseFloat(alertPrice);
    if (!coin) {
      toast.error("Select a coin");
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      toast.error("Enter a valid target price");
      return;
    }
    createAlert.mutate(
      {
        coinId: coin.id,
        symbol: coin.symbol,
        targetPrice: price,
        direction: alertDirection,
      },
      {
        onSuccess: () => {
          utils.alerts.list.invalidate();
          setAlertPrice("");
          toast.success("Price alert created");
        },
        onError: (e) => toast.error(e.message),
      }
    );
  }

  function handleDeleteAlert(id: number) {
    deleteAlert.mutate(
      { id },
      {
        onSuccess: () => {
          firedRef.current.delete(id);
          utils.alerts.list.invalidate();
        },
      }
    );
  }

  const selectedCoinObj = selectedCoin ? coinById.get(selectedCoin) : null;

  return (
    <div className="space-y-6">
      {/* Disclaimer */}
      <div className="flex items-start gap-2 rounded-lg border border-border/30 bg-secondary/20 p-3">
        <Info className="w-4 h-4 text-neon-cyan mt-0.5 shrink-0" />
        <p className="text-xs text-muted-foreground">
          Market data auto-refreshes every 30 seconds while this tab is open.
          Price alerts are checked client-side here — they only fire while the app
          is open and do not send background or push notifications.
        </p>
      </div>

      {/* Selected coin chart */}
      {selectedCoin && (
        <Card className="bg-card/60 backdrop-blur border-border/30">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <CardTitle className="text-lg text-foreground flex items-center gap-2">
                {selectedCoinObj ? (
                  <>
                    <img
                      src={selectedCoinObj.image}
                      alt={selectedCoinObj.name}
                      className="w-6 h-6 rounded-full"
                    />
                    {selectedCoinObj.name} ({selectedCoinObj.symbol.toUpperCase()})
                  </>
                ) : (
                  selectedCoin
                )}
              </CardTitle>
              <div className="flex items-center gap-2">
                {[1, 7, 30, 90].map((d) => (
                  <Button
                    key={d}
                    size="sm"
                    variant={chartDays === d ? "default" : "ghost"}
                    onClick={() => setChartDays(d)}
                    className={
                      chartDays === d
                        ? "bg-neon-cyan/20 text-neon-cyan border border-neon-cyan/30"
                        : "text-muted-foreground"
                    }
                  >
                    {d}D
                  </Button>
                ))}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setSelectedCoin(null)}
                  className="text-muted-foreground hover:text-foreground ml-2"
                >
                  Close
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <LazyPriceChart
              data={historyQuery.data?.prices || []}
              isLoading={historyQuery.isLoading}
            />
          </CardContent>
        </Card>
      )}

      {/* Watchlist */}
      {watchlist.length > 0 && (
        <Card className="bg-card/60 backdrop-blur border-border/30">
          <CardHeader>
            <CardTitle className="text-lg text-foreground flex items-center gap-2">
              <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
              Your Watchlist
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {watchlist.map((w) => {
                const coin = coinById.get(w.coinId);
                return (
                  <div
                    key={w.id}
                    className="flex items-center justify-between rounded-lg border border-border/30 bg-secondary/20 p-3 cursor-pointer hover:border-neon-cyan/40 transition-colors"
                    onClick={() => coin && setSelectedCoin(coin.id)}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {coin && (
                        <img
                          src={coin.image}
                          alt={coin.name}
                          className="w-7 h-7 rounded-full shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">
                          {coin?.name || w.symbol.toUpperCase()}
                        </p>
                        <p className="text-xs text-muted-foreground uppercase">
                          {w.symbol}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      {coin ? (
                        <>
                          <p className="text-sm font-mono font-semibold text-foreground">
                            {formatPrice(coin.current_price)}
                          </p>
                          <PriceChange
                            value={coin.price_change_percentage_24h || 0}
                          />
                        </>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          Price unavailable
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Price alerts */}
      <Card className="bg-card/60 backdrop-blur border-border/30">
        <CardHeader>
          <CardTitle className="text-lg text-foreground flex items-center gap-2">
            <Bell className="w-4 h-4 text-neon-purple" />
            Price Alerts
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Create form */}
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">Coin</Label>
              <Select value={alertCoinId} onValueChange={setAlertCoinId}>
                <SelectTrigger className="w-44 h-9 bg-secondary/30 border-border/50 text-sm">
                  <SelectValue placeholder="Select coin…" />
                </SelectTrigger>
                <SelectContent className="bg-card border-border/50 max-h-72">
                  {coins.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} ({c.symbol.toUpperCase()})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">Condition</Label>
              <Select
                value={alertDirection}
                onValueChange={(v: any) => setAlertDirection(v)}
              >
                <SelectTrigger className="w-32 h-9 bg-secondary/30 border-border/50 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-card border-border/50">
                  <SelectItem value="above">Rises above</SelectItem>
                  <SelectItem value="below">Falls below</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">
                Target price (USD)
              </Label>
              <Input
                type="number"
                placeholder="0.00"
                value={alertPrice}
                onChange={(e) => setAlertPrice(e.target.value)}
                className="w-36 h-9 bg-secondary/30 border-border/50 text-sm"
              />
            </div>
            <Button
              size="sm"
              onClick={handleCreateAlert}
              disabled={createAlert.isPending}
              className="h-9 bg-gradient-to-r from-neon-cyan to-neon-purple text-white"
            >
              {createAlert.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Plus className="w-4 h-4 mr-1" /> Add Alert
                </>
              )}
            </Button>
          </div>

          {/* Alert list */}
          {alerts.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No price alerts yet. Create one above to get notified while this app
              is open.
            </p>
          ) : (
            <div className="space-y-2">
              {alerts.map((a) => {
                const coin = coinById.get(a.coinId);
                return (
                  <div
                    key={a.id}
                    className="flex items-center justify-between rounded-lg border border-border/30 bg-secondary/20 p-3"
                  >
                    <div className="flex items-center gap-2">
                      {a.active ? (
                        <Bell className="w-4 h-4 text-neon-cyan" />
                      ) : (
                        <BellRing className="w-4 h-4 text-neon-green" />
                      )}
                      <div>
                        <p className="text-sm text-foreground">
                          <span className="font-semibold uppercase">
                            {a.symbol}
                          </span>{" "}
                          {a.direction === "above" ? "rises above" : "falls below"}{" "}
                          <span className="font-mono">
                            {formatPrice(parseFloat(a.targetPrice))}
                          </span>
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {a.active
                            ? coin
                              ? `Now ${formatPrice(coin.current_price)}`
                              : "Awaiting price data"
                            : `Triggered${
                                a.triggeredAt
                                  ? ` ${new Date(
                                      a.triggeredAt
                                    ).toLocaleString()}`
                                  : ""
                              }`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {!a.active && (
                        <Badge
                          variant="secondary"
                          className="bg-neon-green/20 text-neon-green border-neon-green/30 text-[10px]"
                        >
                          Triggered
                        </Badge>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteAlert(a.id)}
                        className="text-muted-foreground hover:text-red-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Market table */}
      <Card className="bg-card/60 backdrop-blur border-border/30">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg text-foreground flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-neon-green" />
              Live Markets
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => marketsQuery.refetch()}
              disabled={marketsQuery.isFetching}
              className="text-muted-foreground hover:text-foreground"
            >
              <RefreshCw
                className={`w-4 h-4 ${marketsQuery.isFetching ? "animate-spin" : ""}`}
              />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {marketsQuery.isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-neon-cyan" />
            </div>
          ) : !coins.length ? (
            <p className="text-center text-muted-foreground py-8">
              Unable to load market data. Will retry in 30 seconds.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border/30">
                    <th className="text-center text-xs text-muted-foreground font-medium py-3 px-2 w-10"></th>
                    <th className="text-left text-xs text-muted-foreground font-medium py-3 px-2">
                      #
                    </th>
                    <th className="text-left text-xs text-muted-foreground font-medium py-3 px-2">
                      Coin
                    </th>
                    <th className="text-right text-xs text-muted-foreground font-medium py-3 px-2">
                      Price
                    </th>
                    <th className="text-right text-xs text-muted-foreground font-medium py-3 px-2 hidden sm:table-cell">
                      24h %
                    </th>
                    <th className="text-right text-xs text-muted-foreground font-medium py-3 px-2 hidden md:table-cell">
                      Market Cap
                    </th>
                    <th className="text-right text-xs text-muted-foreground font-medium py-3 px-2 hidden lg:table-cell">
                      Volume (24h)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {coins.map((coin, index) => {
                    const change24h = coin.price_change_percentage_24h || 0;
                    const isWatched = watchedIds.has(coin.id);
                    return (
                      <tr
                        key={coin.id}
                        className="border-b border-border/10 hover:bg-secondary/20 transition-colors"
                      >
                        <td className="py-3 px-2 text-center">
                          <button
                            onClick={() => toggleWatch(coin)}
                            className="p-1 rounded hover:bg-secondary/40"
                            title={
                              isWatched
                                ? "Remove from watchlist"
                                : "Add to watchlist"
                            }
                          >
                            <Star
                              className={`w-4 h-4 ${
                                isWatched
                                  ? "text-yellow-400 fill-yellow-400"
                                  : "text-muted-foreground"
                              }`}
                            />
                          </button>
                        </td>
                        <td className="py-3 px-2 text-sm text-muted-foreground">
                          {coin.market_cap_rank || index + 1}
                        </td>
                        <td
                          className="py-3 px-2 cursor-pointer"
                          onClick={() => setSelectedCoin(coin.id)}
                        >
                          <div className="flex items-center gap-3">
                            <img
                              src={coin.image}
                              alt={coin.name}
                              className="w-7 h-7 rounded-full"
                            />
                            <div>
                              <p className="text-sm font-semibold text-foreground">
                                {coin.name}
                              </p>
                              <p className="text-xs text-muted-foreground uppercase">
                                {coin.symbol}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-2 text-right">
                          <span className="text-sm font-mono font-semibold text-foreground">
                            {formatPrice(coin.current_price)}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-right hidden sm:table-cell">
                          <PriceChange value={change24h} />
                        </td>
                        <td className="py-3 px-2 text-right text-sm text-muted-foreground hidden md:table-cell">
                          {formatNumber(coin.market_cap)}
                        </td>
                        <td className="py-3 px-2 text-right text-sm text-muted-foreground hidden lg:table-cell">
                          {formatNumber(coin.total_volume)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
