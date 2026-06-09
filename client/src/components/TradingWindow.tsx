import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, TrendingUp, TrendingDown, ArrowUpDown, History } from "lucide-react";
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

export default function TradingWindow() {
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
      toast.success(`Trade executed! Total: ${parseFloat(data.total).toFixed(2)} ${selectedPair.quote}`);
      setAmount("");
      balancesQuery.refetch();
      tradesQuery.refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  // Get current price from market data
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

  // Calculate total
  const total = useMemo(() => {
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) return 0;
    return amt * currentPrice;
  }, [amount, currentPrice]);

  // Get relevant balances
  const baseBalance = useMemo(() => {
    const b = balancesQuery.data?.find((b: any) => b.symbol === selectedPair.base);
    return b ? parseFloat(b.balance) : 0;
  }, [balancesQuery.data, selectedPair]);

  const quoteBalance = useMemo(() => {
    const b = balancesQuery.data?.find((b: any) => b.symbol === selectedPair.quote);
    return b ? parseFloat(b.balance) : 0;
  }, [balancesQuery.data, selectedPair]);

  const handleTrade = () => {
    if (!amount || parseFloat(amount) <= 0) {
      toast.error("Enter a valid amount");
      return;
    }
    if (currentPrice <= 0) {
      toast.error("Price data unavailable");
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

  const trades = tradesQuery.data || [];

  return (
    <div className="space-y-4">
      {/* Trading Card */}
      <Card className="bg-card/60 backdrop-blur border-border/30">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ArrowUpDown className="w-5 h-5 text-neon-cyan" />
              <CardTitle className="text-sm font-semibold text-foreground">Trade</CardTitle>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowHistory(!showHistory)}
              className="text-muted-foreground hover:text-foreground h-7 px-2"
            >
              <History className="w-3.5 h-3.5 mr-1" />
              History
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Pair selector */}
          <div className="flex items-center gap-3">
            <Select
              value={`${selectedPair.base}/${selectedPair.quote}`}
              onValueChange={(val) => {
                const pair = TRADING_PAIRS.find(p => `${p.base}/${p.quote}` === val);
                if (pair) setSelectedPair(pair);
              }}
            >
              <SelectTrigger className="bg-input/50 border-border/50 text-foreground w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TRADING_PAIRS.map((p) => (
                  <SelectItem key={`${p.base}/${p.quote}`} value={`${p.base}/${p.quote}`}>
                    {p.base}/{p.quote}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="flex-1 text-right">
              <p className="text-lg font-bold text-foreground font-mono">
                ${currentPrice.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </p>
              <p className={`text-xs flex items-center justify-end gap-1 ${priceChange24h >= 0 ? "text-green-400" : "text-red-400"}`}>
                {priceChange24h >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {priceChange24h.toFixed(2)}% (24h)
              </p>
            </div>
          </div>

          {/* Buy/Sell tabs */}
          <Tabs value={side} onValueChange={(v) => setSide(v as "buy" | "sell")}>
            <TabsList className="w-full bg-secondary/30">
              <TabsTrigger
                value="buy"
                className="flex-1 data-[state=active]:bg-green-500/20 data-[state=active]:text-green-400"
              >
                Buy
              </TabsTrigger>
              <TabsTrigger
                value="sell"
                className="flex-1 data-[state=active]:bg-red-500/20 data-[state=active]:text-red-400"
              >
                Sell
              </TabsTrigger>
            </TabsList>

            <TabsContent value="buy" className="mt-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Available: {quoteBalance.toFixed(2)} {selectedPair.quote}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-5 px-1 text-xs text-neon-cyan"
                  onClick={() => {
                    if (currentPrice > 0) {
                      setAmount((quoteBalance / currentPrice).toFixed(8));
                    }
                  }}
                >
                  Max
                </Button>
              </div>
              <div className="space-y-2">
                <Label className="text-xs text-foreground">Amount ({selectedPair.base})</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="bg-input/50 border-border/50 text-foreground font-mono"
                />
              </div>
              <div className="bg-secondary/20 rounded-lg p-3 space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Price</span>
                  <span className="text-foreground font-mono">${currentPrice.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Total</span>
                  <span className="text-foreground font-mono font-semibold">
                    {total.toFixed(2)} {selectedPair.quote}
                  </span>
                </div>
              </div>
              <Button
                onClick={handleTrade}
                disabled={executeMutation.isPending || !amount || parseFloat(amount) <= 0}
                className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold"
              >
                {executeMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <TrendingUp className="w-4 h-4 mr-2" />
                )}
                Buy {selectedPair.base}
              </Button>
            </TabsContent>

            <TabsContent value="sell" className="mt-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Available: {baseBalance.toFixed(8)} {selectedPair.base}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-5 px-1 text-xs text-neon-cyan"
                  onClick={() => setAmount(baseBalance.toString())}
                >
                  Max
                </Button>
              </div>
              <div className="space-y-2">
                <Label className="text-xs text-foreground">Amount ({selectedPair.base})</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="bg-input/50 border-border/50 text-foreground font-mono"
                />
              </div>
              <div className="bg-secondary/20 rounded-lg p-3 space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Price</span>
                  <span className="text-foreground font-mono">${currentPrice.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">You Receive</span>
                  <span className="text-foreground font-mono font-semibold">
                    {total.toFixed(2)} {selectedPair.quote}
                  </span>
                </div>
              </div>
              <Button
                onClick={handleTrade}
                disabled={executeMutation.isPending || !amount || parseFloat(amount) <= 0}
                className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold"
              >
                {executeMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <TrendingDown className="w-4 h-4 mr-2" />
                )}
                Sell {selectedPair.base}
              </Button>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Trade History */}
      {showHistory && (
        <Card className="bg-card/60 backdrop-blur border-border/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Trade History</CardTitle>
          </CardHeader>
          <CardContent>
            {trades.length === 0 ? (
              <p className="text-center text-muted-foreground text-sm py-4">No trades yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Side</TableHead>
                      <TableHead className="text-xs">Pair</TableHead>
                      <TableHead className="text-xs">Amount</TableHead>
                      <TableHead className="text-xs">Price</TableHead>
                      <TableHead className="text-xs">Total</TableHead>
                      <TableHead className="text-xs">Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {trades.slice(0, 20).map((t: any) => (
                      <TableRow key={t.id}>
                        <TableCell>
                          <Badge
                            variant="secondary"
                            className={t.side === "buy"
                              ? "bg-green-500/10 text-green-400 border-green-500/30"
                              : "bg-red-500/10 text-red-400 border-red-500/30"
                            }
                          >
                            {t.side}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-foreground font-mono">
                          {t.baseCoin}/{t.quoteCoin}
                        </TableCell>
                        <TableCell className="text-xs text-foreground font-mono">
                          {parseFloat(t.amount).toFixed(6)}
                        </TableCell>
                        <TableCell className="text-xs text-foreground font-mono">
                          ${parseFloat(t.price).toLocaleString()}
                        </TableCell>
                        <TableCell className="text-xs text-foreground font-mono">
                          {parseFloat(t.total).toFixed(2)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(t.createdAt).toLocaleDateString()}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
