import { useMemo } from "react";
import { Loader2 } from "lucide-react";

interface PriceChartProps {
  data: [number, number][];
  isLoading?: boolean;
}

export default function LazyPriceChart({ data, isLoading }: PriceChartProps) {
  const chartData = useMemo(() => {
    // Downsample to max 100 points for performance
    const maxPoints = 100;
    if (!data || data.length <= maxPoints) return data;
    const step = Math.ceil(data.length / maxPoints);
    return data.filter((_, i) => i % step === 0);
  }, [data]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-80 bg-secondary/20 rounded-lg border border-border/20">
        <Loader2 className="w-8 h-8 animate-spin text-neon-cyan" />
      </div>
    );
  }

  if (!chartData || !chartData.length) {
    return (
      <div className="flex items-center justify-center h-80 bg-secondary/20 rounded-lg border border-border/20 text-muted-foreground">
        No chart data available
      </div>
    );
  }

  const prices = chartData.map(d => d[1]);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const range = max - min || 1;
  const width = 800;
  const height = 300;
  const padding = 40;

  const chartWidth = width - padding * 2;
  const chartHeight = height - padding * 2;

  const lastIndex = chartData.length - 1;
  const getX = (i: number) =>
    lastIndex === 0
      ? padding + chartWidth / 2
      : padding + (i / lastIndex) * chartWidth;

  const points = chartData.map((d, i) => {
    const x = getX(i);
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
  const formatLabelDate = (ts: number) =>
    new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });

  const xLabels =
    lastIndex === 0
      ? [{ x: getX(0), label: formatLabelDate(chartData[0][0]) }]
      : Array.from({ length: 5 }, (_, i) => {
          const idx = Math.floor((i / 4) * lastIndex);
          const x = getX(idx);
          return { x, label: formatLabelDate(chartData[idx][0]) };
        });

  return (
    <div className="overflow-x-auto bg-secondary/20 rounded-lg border border-border/20 p-4">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="mx-auto"
        style={{ minWidth: "100%" }}
      >
        {/* Grid lines */}
        {yLabels.map((label, i) => (
          <line
            key={`grid-${i}`}
            x1={padding}
            y1={label.y}
            x2={width - padding}
            y2={label.y}
            stroke="#333"
            strokeWidth="0.5"
            strokeDasharray="4"
          />
        ))}

        {/* Gradient definition */}
        <defs>
          <linearGradient id="chartGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={color} stopOpacity="0.3" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Fill area */}
        <path d={fillD} fill="url(#chartGradient)" />

        {/* Line */}
        <polyline
          points={points.map(p => `${p.x},${p.y}`).join(" ")}
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Single-point marker */}
        {points.length === 1 && (
          <circle cx={points[0].x} cy={points[0].y} r="4" fill={color} />
        )}

        {/* Y-axis labels */}
        {yLabels.map((label, i) => (
          <g key={`y-label-${i}`}>
            <line
              x1={padding - 5}
              y1={label.y}
              x2={padding}
              y2={label.y}
              stroke="#666"
              strokeWidth="1"
            />
            <text
              x={padding - 10}
              y={label.y}
              textAnchor="end"
              dominantBaseline="middle"
              className="text-xs fill-muted-foreground"
            >
              ${label.val.toFixed(0)}
            </text>
          </g>
        ))}

        {/* X-axis labels */}
        {xLabels.map((label, i) => (
          <g key={`x-label-${i}`}>
            <line
              x1={label.x}
              y1={height - padding}
              x2={label.x}
              y2={height - padding + 5}
              stroke="#666"
              strokeWidth="1"
            />
            <text
              x={label.x}
              y={height - padding + 20}
              textAnchor="middle"
              className="text-xs fill-muted-foreground"
            >
              {label.label}
            </text>
          </g>
        ))}

        {/* Axes */}
        <line
          x1={padding}
          y1={padding}
          x2={padding}
          y2={height - padding}
          stroke="#666"
          strokeWidth="1"
        />
        <line
          x1={padding}
          y1={height - padding}
          x2={width - padding}
          y2={height - padding}
          stroke="#666"
          strokeWidth="1"
        />
      </svg>
    </div>
  );
}
