import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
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
  ArrowUpDown,
  Loader2,
  Check,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";

const TRADING_PAIRS = [
  { base: "BTC", quote: "USDT", coinId: "bitcoin" },
  { base: "ETH", quote: "USDT", coinId: "ethereum" },
  { base: "SOL", quote: "USDT", coinId: "solana" },
  { base: "BNB", quote: "USDT", coinId: "binancecoin" },
  { base: "AVAX", quote: "USDT", coinId: "avalanche-2" },
  { base: "MATIC", quote: "USDT", coinId: "matic-network" },
  { base: "LTC", quote: "USDT", coinId: "litecoin" },
  { base: "ETC", quote: "USDT", coinId: "ethereum-classic" },
  { base: "TRX", quote: "USDT", coinId: "tron" },
  { base: "ATOM", quote: "USDT", coinId: "cosmos" },
  { base: "ARB", quote: "USDT", coinId: "arbitrum" },
  { base: "OP", quote: "USDT", coinId: "optimism" },
];

export default function TradingPanel() {
  const [selectedPair, setSelectedPair] = useState(TRADING_PAIRS[0]);
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [amount, setAmount] = useState("");
  const [showHistory, setShowHistory] = useState(false);

  const marketQuery = trpc.market.topCoins.useQuery(undefined, {
    refetchInterval: 30000,
  });

  const balancesQuery = trpc.balance.myBalances.useQuery();
  const tradesQuery = trpc.trading.history.useQuery();

  const executeMutation = trpc.trading.execute.useMutation({
    onSuccess: (data) => {
      toast.success(
        `${side.toUpperCase()} order executed! Total: ${parseFloat(data.total).toFixed(2)} ${selectedPair.quote}`
      );
      setAmount("");
      balancesQuery.refetch();
      tradesQuery.refetch();
    },
    onError: (err: any) => {
      toast.error(err.message || "Trade failed");
    },
  });

  const currentPrice = useMemo(() => {
    if (!marketQuery.data) return 0;
    const coin = marketQuery.data.find((c: any) => c.id === selectedPair.coinId);
    return coin?.current_price || 0;
  }, [marketQuery.data, selectedPair]);

  const priceChange24h = useMemo(() => {
    if (!marketQuery.data) return 0;
    const coin = marketQuery.data.find((c: any) => c.id === selectedPair.coinId);
    return coin?.price_change_percentage_24h || 0;
  }, [marketQuery.data, selectedPair]);

  const total = useMemo(() => {
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) return 0;
    return amt * currentPrice;
  }, [amount, currentPrice]);

  const baseBalance = useMemo(() => {
    const b = balancesQuery.data?.find((b: any) => b.symbol === selectedPair.base);
    return b ? parseFloat(b.balance) : 0;
  }, [balancesQuery.data, selectedPair]);

  const quoteBalance = useMemo(() => {
    const b = balancesQuery.data?.find((b: any) => b.symbol === selectedPair.quote);
    return b ? parseFloat(b.balance) : 0;
  }, [balancesQuery.data, selectedPair]);

  const canExecute = useMemo(() => {
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) return false;
    if (side === "buy") {
      return total <= quoteBalance;
    } else {
      return amt <= baseBalance;
    }
  }, [amount, side, total, baseBalance, quoteBalance]);

  const handleTrade = () => {
    if (!amount || parseFloat(amount) <= 0) {
      toast.error("Enter a valid amount");
      return;
    }
    if (currentPrice <= 0) {
      toast.error("Price data unavailable");
      return;
    }
    if (!canExecute) {
      toast.error("Insufficient balance");
      return;
    }
    executeMutation.mutate({
      side,
      baseCoin: selectedPair.base,
      quoteCoin: selectedPair.quote,
      amount,
      price: currentPrice.toString(),
    });
  };

  const isPositive = priceChange24h >= 0;

  return (
    <div className="space-y-6">
      {/* Trading Card */}
      <Card className="bg-gradient-to-br from-card/80 to-card/40 backdrop-blur border-border/30 overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 right-0 w-32 h-32 bg-neon-purple/5 rounded-full blur-3xl" />
        </div>
        <CardHeader className="relative z-10 border-b border-border/20">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <ArrowUpDown className="w-5 h-5 text-neon-cyan" />
              Trading
            </CardTitle>
            <Badge variant="outline" className="text-xs">
              Live Prices
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-6 relative z-10">
          <div className="space-y-6">
            {/* Pair Selector */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">
                Trading Pair
              </label>
              <Select
                value={selectedPair.base}
                onValueChange={(base) => {
                  const pair = TRADING_PAIRS.find((p) => p.base === base);
                  if (pair) setSelectedPair(pair);
                }}
              >
                <SelectTrigger className="bg-secondary/30 border-border/50 text-foreground">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-card border-border/50">
                  {TRADING_PAIRS.map((pair) => (
                    <SelectItem key={pair.base} value={pair.base}>
                      {pair.base} / {pair.quote}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Price Info */}
            <div className="grid grid-cols-2 gap-4 p-4 bg-secondary/20 rounded-lg border border-border/20">
              <div>
                <p className="text-xs text-muted-foreground mb-1">Current Price</p>
                <p className="text-lg font-bold text-foreground">
                  ${currentPrice.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground mb-1">24h Change</p>
                <div className="flex items-center justify-end gap-1">
                  {isPositive ? (
                    <TrendingUp className="w-4 h-4 text-neon-green" />
                  ) : (
                    <TrendingDown className="w-4 h-4 text-red-400" />
                  )}
                  <p
                    className={`text-lg font-bold ${
                      isPositive ? "text-neon-green" : "text-red-400"
                    }`}
                  >
                    {isPositive ? "+" : ""}
                    {priceChange24h.toFixed(2)}%
                  </p>
                </div>
              </div>
            </div>

            {/* Buy/Sell Tabs */}
            <Tabs
              value={side}
              onValueChange={(val) => setSide(val as "buy" | "sell")}
              className="w-full"
            >
              <TabsList className="grid w-full grid-cols-2 bg-secondary/30 border border-border/20">
                <TabsTrigger
                  value="buy"
                  className="data-[state=active]:bg-neon-green/20 data-[state=active]:text-neon-green"
                >
                  <TrendingUp className="w-4 h-4 mr-2" /> Buy
                </TabsTrigger>
                <TabsTrigger
                  value="sell"
                  className="data-[state=active]:bg-red-500/20 data-[state=active]:text-red-400"
                >
                  <TrendingDown className="w-4 h-4 mr-2" /> Sell
                </TabsTrigger>
              </TabsList>

              <TabsContent value="buy" className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">
                    Amount ({selectedPair.base})
                  </label>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      placeholder="0.00"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="bg-secondary/30 border-border/50 text-foreground"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        if (currentPrice > 0) {
                          const maxAmount = (quoteBalance / currentPrice).toString();
                          setAmount(maxAmount);
                        }
                      }}
                      className="text-xs"
                    >
                      Max
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    Available: {quoteBalance.toLocaleString(undefined, { maximumFractionDigits: 2 })}{" "}
                    {selectedPair.quote}
                  </p>
                </div>

                <div className="p-4 bg-secondary/20 rounded-lg border border-border/20">
                  <p className="text-xs text-muted-foreground mb-1">Total Cost</p>
                  <p className="text-2xl font-bold gradient-text">
                    ${total.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                  </p>
                  <p className="text-xs text-muted-foreground mt-2">
                    Available: {quoteBalance.toLocaleString(undefined, { maximumFractionDigits: 2 })}{" "}
                    {selectedPair.quote}
                  </p>
                </div>

                <Button
                  onClick={handleTrade}
                  disabled={!canExecute || executeMutation.isPending || !amount}
                  className="w-full bg-gradient-to-r from-neon-green to-neon-cyan text-white font-semibold hover:opacity-90 disabled:opacity-50"
                >
                  {executeMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Processing
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 mr-2" /> Buy {selectedPair.base}
                    </>
                  )}
                </Button>
              </TabsContent>

              <TabsContent value="sell" className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">
                    Amount ({selectedPair.base})
                  </label>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      placeholder="0.00"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="bg-secondary/30 border-border/50 text-foreground"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setAmount(baseBalance.toString())}
                      className="text-xs"
                    >
                      Max
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    Available: {baseBalance.toLocaleString(undefined, { maximumFractionDigits: 8 })}{" "}
                    {selectedPair.base}
                  </p>
                </div>

                <div className="p-4 bg-secondary/20 rounded-lg border border-border/20">
                  <p className="text-xs text-muted-foreground mb-1">Total Revenue</p>
                  <p className="text-2xl font-bold gradient-text">
                    ${total.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                  </p>
                  <p className="text-xs text-muted-foreground mt-2">
                    You will receive {selectedPair.quote}
                  </p>
                </div>

                <Button
                  onClick={handleTrade}
                  disabled={!canExecute || executeMutation.isPending || !amount}
                  className="w-full bg-gradient-to-r from-red-500 to-orange-500 text-white font-semibold hover:opacity-90 disabled:opacity-50"
                >
                  {executeMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Processing
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 mr-2" /> Sell {selectedPair.base}
                    </>
                  )}
                </Button>
              </TabsContent>
            </Tabs>

            {/* Warnings */}
            {amount && !canExecute && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg flex gap-2">
                <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-red-300">
                  Insufficient {side === "buy" ? selectedPair.quote : selectedPair.base} balance
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Recent Trades */}
      {tradesQuery.data && tradesQuery.data.length > 0 && (
        <Card className="bg-card/60 backdrop-blur border-border/30">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">Recent Trades</CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowHistory(!showHistory)}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                {showHistory ? "Hide" : "Show"} All
              </Button>
            </div>
          </CardHeader>
          {showHistory && (
            <CardContent>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {tradesQuery.data.slice(0, 5).map((trade: any) => (
                  <div
                    key={trade.id}
                    className="flex items-center justify-between p-3 bg-secondary/20 rounded-lg border border-border/20"
                  >
                    <div className="flex items-center gap-3">
                      {trade.side === "buy" ? (
                        <TrendingUp className="w-4 h-4 text-neon-green" />
                      ) : (
                        <TrendingDown className="w-4 h-4 text-red-400" />
                      )}
                      <div>
                        <p className="text-sm font-medium text-foreground">
                          {trade.side.toUpperCase()} {trade.baseCoin}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(trade.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-foreground">
                        {trade.amount} {trade.baseCoin}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        @ ${parseFloat(trade.price).toFixed(2)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          )}
        </Card>
      )}
    </div>
  );
}
