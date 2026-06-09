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
} from "recharts";
import { Wallet, TrendingUp, TrendingDown, Loader2 } from "lucide-react";

export default function PortfolioOverview() {
  const balancesQuery = trpc.balance.myBalances.useQuery();
  const balances = balancesQuery.data || [];

  // Calculate total portfolio value (in USDT equivalent)
  const totalValue = useMemo(() => {
    return balances.reduce((sum, b) => {
      const val = parseFloat(b.balance) || 0;
      return sum + val;
    }, 0);
  }, [balances]);

  // Mock 7-day performance data
  const performanceData = useMemo(() => {
    const baseValue = totalValue * 0.95;
    return [
      { day: "Mon", value: baseValue * 0.92 },
      { day: "Tue", value: baseValue * 0.95 },
      { day: "Wed", value: baseValue * 0.98 },
      { day: "Thu", value: baseValue * 1.02 },
      { day: "Fri", value: baseValue * 1.05 },
      { day: "Sat", value: baseValue * 1.03 },
      { day: "Sun", value: totalValue },
    ];
  }, [totalValue]);

  const change24h = useMemo(() => {
    if (performanceData.length < 2) return 0;
    const prev = performanceData[performanceData.length - 2].value;
    const current = performanceData[performanceData.length - 1].value;
    return ((current - prev) / prev) * 100;
  }, [performanceData]);

  const isPositive = change24h >= 0;

  if (balancesQuery.isLoading) {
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
                <p className="text-sm font-medium text-muted-foreground">Total Portfolio Value</p>
              </div>
              <h2 className="text-4xl font-bold gradient-text">
                ${totalValue.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </h2>
            </div>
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
              {Math.abs(change24h).toFixed(2)}%
            </Badge>
          </div>

          {/* 7-Day Chart */}
          <div className="h-48 -mx-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={performanceData}>
                <defs>
                  <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00d9ff" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#00d9ff" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="day"
                  stroke="#666"
                  style={{ fontSize: "12px" }}
                  tick={{ fill: "#999" }}
                />
                <YAxis
                  stroke="#666"
                  style={{ fontSize: "12px" }}
                  tick={{ fill: "#999" }}
                  domain={["dataMin - 100", "dataMax + 100"]}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "rgba(10, 10, 15, 0.95)",
                    border: "1px solid rgba(0, 217, 255, 0.3)",
                    borderRadius: "8px",
                  }}
                  labelStyle={{ color: "#00d9ff" }}
                  formatter={(value: any) => `$${value.toFixed(2)}`}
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
        </CardContent>
      </Card>

      {/* Asset Breakdown */}
      {balances.length > 0 ? (
        <Card className="bg-card/60 backdrop-blur border-border/30">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-neon-cyan" />
              Asset Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {balances.map((balance) => {
                const value = parseFloat(balance.balance) || 0;
                const percentage = totalValue > 0 ? (value / totalValue) * 100 : 0;
                return (
                  <div
                    key={balance.id}
                    className="group relative overflow-hidden rounded-lg bg-gradient-to-br from-secondary/50 to-secondary/20 border border-border/30 p-4 hover:border-neon-cyan/50 transition-all duration-300"
                  >
                    <div className="absolute inset-0 bg-gradient-to-br from-neon-cyan/0 to-neon-cyan/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                    <div className="relative z-10">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-sm font-semibold text-foreground">{balance.symbol}</p>
                        <Badge variant="secondary" className="text-xs">
                          {percentage.toFixed(1)}%
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mb-3">
                        ${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                      </p>
                      <div className="w-full h-1.5 bg-secondary/50 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-neon-cyan to-neon-purple rounded-full transition-all duration-500"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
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
