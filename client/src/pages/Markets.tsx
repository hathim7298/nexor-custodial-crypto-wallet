import { useState, useEffect, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  TrendingUp,
  TrendingDown,
  RefreshCw,
  ArrowLeft,
  BarChart3,
  Loader2,
} from "lucide-react";
import { useLocation } from "wouter";
import LazyPriceChart from "@/components/LazyPriceChart";

// Mini sparkline component
function Sparkline({ data, positive }: { data: number[]; positive: boolean }) {
  if (!data || data.length < 2) return null;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const width = 120;
  const height = 40;
  const step = width / (data.length - 1);

  const points = data
    .map((val, i) => {
      const x = i * step;
      const y = height - ((val - min) / range) * height;
      return `${x},${y}`;
    })
    .join(" ");

  const color = positive ? "#22c55e" : "#ef4444";

  return (
    <svg width={width} height={height} className="overflow-visible">
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Format large numbers
function formatNumber(num: number): string {
  if (num >= 1e12) return `$${(num / 1e12).toFixed(2)}T`;
  if (num >= 1e9) return `$${(num / 1e9).toFixed(2)}B`;
  if (num >= 1e6) return `$${(num / 1e6).toFixed(2)}M`;
  return `$${num.toLocaleString()}`;
}

function formatPrice(price: number): string {
  if (price >= 1000) return `$${price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (price >= 1) return `$${price.toFixed(4)}`;
  return `$${price.toFixed(6)}`;
}

export default function Markets() {
  const [, navigate] = useLocation();
  const [selectedCoin, setSelectedCoin] = useState<string | null>(null);
  const [chartDays, setChartDays] = useState(7);

  const marketsQuery = trpc.market.topCoins.useQuery(undefined, {
    refetchInterval: 30000, // Auto-refresh every 30 seconds
  });

  const historyQuery = trpc.market.coinHistory.useQuery(
    { coinId: selectedCoin || "", days: chartDays },
    { enabled: !!selectedCoin }
  );

  const coins = marketsQuery.data || [];

  return (
    <div className="min-h-screen bg-[#0a0a0f] relative">
      {/* Background effects */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-neon-cyan/3 rounded-full blur-[120px]" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-neon-purple/3 rounded-full blur-[120px]" />
      </div>

      {/* Header */}
      <header className="relative z-10 border-b border-border/30 bg-[#0a0a0f]/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/dashboard")}
              className="text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="w-4 h-4 mr-1" /> Dashboard
            </Button>
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-neon-cyan" />
              <h1 className="text-xl font-bold gradient-text">Live Markets</h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="secondary" className="text-xs">
              Auto-refresh: 30s
            </Badge>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => marketsQuery.refetch()}
              disabled={marketsQuery.isFetching}
              className="text-muted-foreground hover:text-foreground"
            >
              <RefreshCw className={`w-4 h-4 ${marketsQuery.isFetching ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-7xl mx-auto px-6 py-8">
        {/* Selected coin chart */}
        {selectedCoin && (
          <Card className="bg-card/60 backdrop-blur border-border/30 mb-6">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg text-foreground flex items-center gap-2">
                  {(() => {
                    const coin = coins.find(c => c.id === selectedCoin);
                    return coin ? (
                      <>
                        <img src={coin.image} alt={coin.name} className="w-6 h-6 rounded-full" />
                        {coin.name} ({coin.symbol.toUpperCase()}) Price Chart
                      </>
                    ) : selectedCoin;
                  })()}
                </CardTitle>
                <div className="flex items-center gap-2">
                  {[1, 7, 30, 90].map(d => (
                    <Button
                      key={d}
                      size="sm"
                      variant={chartDays === d ? "default" : "ghost"}
                      onClick={() => setChartDays(d)}
                      className={chartDays === d ? "bg-neon-cyan/20 text-neon-cyan border border-neon-cyan/30" : "text-muted-foreground"}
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

        {/* Market table */}
        <Card className="bg-card/60 backdrop-blur border-border/30">
          <CardHeader>
            <CardTitle className="text-lg text-foreground flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-neon-green" />
              Top 15 Cryptocurrencies
            </CardTitle>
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
                      <th className="text-left text-xs text-muted-foreground font-medium py-3 px-2">#</th>
                      <th className="text-left text-xs text-muted-foreground font-medium py-3 px-2">Coin</th>
                      <th className="text-right text-xs text-muted-foreground font-medium py-3 px-2">Price</th>
                      <th className="text-right text-xs text-muted-foreground font-medium py-3 px-2">1h %</th>
                      <th className="text-right text-xs text-muted-foreground font-medium py-3 px-2">24h %</th>
                      <th className="text-right text-xs text-muted-foreground font-medium py-3 px-2">7d %</th>
                      <th className="text-right text-xs text-muted-foreground font-medium py-3 px-2">Market Cap</th>
                      <th className="text-right text-xs text-muted-foreground font-medium py-3 px-2">Volume (24h)</th>
                      <th className="text-center text-xs text-muted-foreground font-medium py-3 px-2">7D Chart</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coins.map((coin, index) => {
                      const change24h = coin.price_change_percentage_24h || 0;
                      const change1h = coin.price_change_percentage_1h_in_currency || 0;
                      const change7d = coin.price_change_percentage_7d_in_currency || 0;
                      const sparklineData = coin.sparkline_in_7d?.price || [];

                      return (
                        <tr
                          key={coin.id}
                          className="border-b border-border/10 hover:bg-secondary/20 transition-colors cursor-pointer"
                          onClick={() => setSelectedCoin(coin.id)}
                        >
                          <td className="py-4 px-2 text-sm text-muted-foreground">
                            {coin.market_cap_rank || index + 1}
                          </td>
                          <td className="py-4 px-2">
                            <div className="flex items-center gap-3">
                              <img
                                src={coin.image}
                                alt={coin.name}
                                className="w-8 h-8 rounded-full"
                              />
                              <div>
                                <p className="text-sm font-semibold text-foreground">{coin.name}</p>
                                <p className="text-xs text-muted-foreground uppercase">{coin.symbol}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-2 text-right">
                            <span className="text-sm font-mono font-semibold text-foreground">
                              {formatPrice(coin.current_price)}
                            </span>
                          </td>
                          <td className="py-4 px-2 text-right">
                            <PriceChange value={change1h} />
                          </td>
                          <td className="py-4 px-2 text-right">
                            <PriceChange value={change24h} />
                          </td>
                          <td className="py-4 px-2 text-right">
                            <PriceChange value={change7d} />
                          </td>
                          <td className="py-4 px-2 text-right text-sm text-muted-foreground">
                            {formatNumber(coin.market_cap)}
                          </td>
                          <td className="py-4 px-2 text-right text-sm text-muted-foreground">
                            {formatNumber(coin.total_volume)}
                          </td>
                          <td className="py-4 px-2 flex justify-center">
                            <Sparkline
                              data={sparklineData.length > 20 ? sparklineData.filter((_, i) => i % Math.ceil(sparklineData.length / 40) === 0) : sparklineData}
                              positive={change7d >= 0}
                            />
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
      </main>
    </div>
  );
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

function PriceChart({ data }: { data: [number, number][] }) {
  const chartData = useMemo(() => {
    // Downsample to max 100 points for performance
    const maxPoints = 100;
    if (data.length <= maxPoints) return data;
    const step = Math.ceil(data.length / maxPoints);
    return data.filter((_, i) => i % step === 0);
  }, [data]);

  if (!chartData.length) return null;

  const prices = chartData.map(d => d[1]);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const range = max - min || 1;
  const width = 800;
  const height = 300;
  const padding = 40;

  const chartWidth = width - padding * 2;
  const chartHeight = height - padding * 2;

  const points = chartData.map((d, i) => {
    const x = padding + (i / (chartData.length - 1)) * chartWidth;
    const y = padding + chartHeight - ((d[1] - min) / range) * chartHeight;
    return { x, y, price: d[1], time: d[0] };
  });

  const pathD = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`)
    .join(" ");

  // Gradient fill path
  const fillD = `${pathD} L ${points[points.length - 1].x} ${height - padding} L ${padding} ${height - padding} Z`;

  const isPositive = prices[prices.length - 1] >= prices[0];
  const color = isPositive ? "#22c55e" : "#ef4444";

  // Y-axis labels
  const yLabels = Array.from({ length: 5 }, (_, i) => {
    const val = min + (range * i) / 4;
    const y = padding + chartHeight - (i / 4) * chartHeight;
    return { val, y };
  });

  // X-axis labels
  const xLabels = Array.from({ length: 5 }, (_, i) => {
    const idx = Math.floor((i / 4) * (chartData.length - 1));
    const x = padding + (idx / (chartData.length - 1)) * chartWidth;
    const date = new Date(chartData[idx][0]);
    return { x, label: date.toLocaleDateString(undefined, { month: "short", day: "numeric" }) };
  });

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto min-h-[200px]" preserveAspectRatio="xMidYMid meet">
        {/* Grid lines */}
        {yLabels.map((label, i) => (
          <g key={i}>
            <line
              x1={padding}
              y1={label.y}
              x2={width - padding}
              y2={label.y}
              stroke="rgba(255,255,255,0.05)"
              strokeDasharray="4,4"
            />
            <text
              x={padding - 8}
              y={label.y + 4}
              textAnchor="end"
              className="text-[10px]"
              fill="rgba(255,255,255,0.4)"
            >
              {formatPrice(label.val)}
            </text>
          </g>
        ))}

        {/* X-axis labels */}
        {xLabels.map((label, i) => (
          <text
            key={i}
            x={label.x}
            y={height - 10}
            textAnchor="middle"
            className="text-[10px]"
            fill="rgba(255,255,255,0.4)"
          >
            {label.label}
          </text>
        ))}

        {/* Gradient fill */}
        <defs>
          <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.3" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={fillD} fill="url(#chartGradient)" />

        {/* Line */}
        <path d={pathD} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

        {/* Current price dot */}
        <circle
          cx={points[points.length - 1].x}
          cy={points[points.length - 1].y}
          r="4"
          fill={color}
          stroke="#0a0a0f"
          strokeWidth="2"
        />
      </svg>
    </div>
  );
}
