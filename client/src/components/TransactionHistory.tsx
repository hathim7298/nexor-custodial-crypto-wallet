import { useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowUpRight,
  ArrowDownLeft,
  Loader2,
  Download,
  Filter,
} from "lucide-react";
import { toast } from "sonner";
import { buildPriceMap, usdValue } from "@/lib/valuation";

// Escape a single CSV field per RFC 4180: wrap in quotes when it contains a
// comma, quote, or newline, and double any embedded quotes. We also neutralize
// spreadsheet formula injection: a field starting with =, +, -, @, tab, or CR
// is executed as a formula by Excel/Sheets, so we prefix it with a single
// quote to force literal text.
function csvEscape(value: unknown): string {
  let s = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export default function TransactionHistory() {
  const [filterType, setFilterType] = useState<"all" | "credit" | "debit">("all");
  const [searchSymbol, setSearchSymbol] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const transactionsQuery = trpc.balance.myTransactions.useQuery();
  const transactions = transactionsQuery.data || [];

  // Live prices let us total credits/debits in honest USD. Transaction amounts
  // are native token quantities, so they cannot be summed across symbols
  // without conversion.
  const marketsQuery = trpc.market.topCoins.useQuery(undefined, {
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
  const priceMap = useMemo(
    () => buildPriceMap(marketsQuery.data || []),
    [marketsQuery.data]
  );
  const pricesReady = priceMap.size > 0;

  const filteredTransactions = useMemo(() => {
    const fromTs = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : null;
    const toTs = toDate ? new Date(`${toDate}T23:59:59.999`).getTime() : null;
    return transactions
      .filter((t: any) => filterType === "all" || t.type === filterType)
      .filter(
        (t: any) =>
          searchSymbol === "" ||
          t.symbol.toLowerCase().includes(searchSymbol.toLowerCase())
      )
      .filter((t: any) => {
        if (fromTs === null && toTs === null) return true;
        const ts = new Date(t.createdAt).getTime();
        if (fromTs !== null && ts < fromTs) return false;
        if (toTs !== null && ts > toTs) return false;
        return true;
      })
      .sort(
        (a: any, b: any) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }, [transactions, filterType, searchSymbol, fromDate, toDate]);

  const stats = useMemo(() => {
    let credits = 0;
    let debits = 0;
    const unpriced = new Set<string>();
    for (const t of transactions as any[]) {
      const qty = parseFloat(t.amount) || 0;
      const value = usdValue(t.symbol, qty, priceMap);
      if (value === undefined) {
        unpriced.add(t.symbol);
        continue;
      }
      if (t.type === "credit") credits += value;
      else debits += value;
    }
    return { credits, debits, unpricedCount: unpriced.size };
  }, [transactions, priceMap]);

  function handleExport() {
    if (!filteredTransactions.length) {
      toast.error("No transactions to export");
      return;
    }
    const header = ["Type", "Symbol", "Amount", "Note", "Date"];
    const rows = filteredTransactions.map((tx: any) =>
      [
        tx.type,
        tx.symbol,
        tx.amount,
        tx.note || "",
        new Date(tx.createdAt).toISOString(),
      ]
        .map(csvEscape)
        .join(",")
    );
    const csv = [header.join(","), ...rows].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nexor-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredTransactions.length} transaction(s)`);
  }

  if (transactionsQuery.isLoading) {
    return (
      <Card className="bg-card/60 backdrop-blur border-border/30">
        <CardContent className="p-8 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-neon-cyan" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="bg-gradient-to-br from-neon-green/10 to-card/40 backdrop-blur border-border/30">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                  Total Credits
                </p>
                <p className="text-2xl font-bold text-neon-green">
                  {pricesReady
                    ? `$${stats.credits.toLocaleString(undefined, {
                        maximumFractionDigits: 2,
                      })}`
                    : "—"}
                </p>
              </div>
              <ArrowDownLeft className="w-8 h-8 text-neon-green/30" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-red-500/10 to-card/40 backdrop-blur border-border/30">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                  Total Debits
                </p>
                <p className="text-2xl font-bold text-red-400">
                  {pricesReady
                    ? `$${stats.debits.toLocaleString(undefined, {
                        maximumFractionDigits: 2,
                      })}`
                    : "—"}
                </p>
              </div>
              <ArrowUpRight className="w-8 h-8 text-red-500/30" />
            </div>
          </CardContent>
        </Card>
      </div>

      <p className="text-[11px] text-muted-foreground -mt-2">
        {pricesReady
          ? `Totals are valued at live market prices${
              stats.unpricedCount > 0
                ? ` and exclude ${stats.unpricedCount} asset${
                    stats.unpricedCount > 1 ? "s" : ""
                  } with no live price`
                : ""
            }.`
          : "Live prices unavailable — credit/debit totals can't be shown in USD right now."}
      </p>

      {/* Transactions Table */}
      <Card className="bg-card/60 backdrop-blur border-border/30 overflow-hidden">
        <CardHeader className="border-b border-border/20">
          <div className="flex items-center justify-between mb-4">
            <CardTitle className="flex items-center gap-2">
              <Filter className="w-5 h-5 text-neon-cyan" />
              Transaction History
            </CardTitle>
            <Button
              variant="outline"
              size="sm"
              className="text-xs"
              onClick={handleExport}
              disabled={!filteredTransactions.length}
            >
              <Download className="w-3.5 h-3.5 mr-1" /> Export CSV
            </Button>
          </div>

          {/* Filters */}
          <div className="flex gap-3 flex-wrap items-end">
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">Type</Label>
              <Select value={filterType} onValueChange={(val: any) => setFilterType(val)}>
                <SelectTrigger className="w-40 h-9 bg-secondary/30 border-border/50 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-card border-border/50">
                  <SelectItem value="all">All Transactions</SelectItem>
                  <SelectItem value="credit">Credits Only</SelectItem>
                  <SelectItem value="debit">Debits Only</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">From</Label>
              <Input
                type="date"
                value={fromDate}
                max={toDate || undefined}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-40 h-9 bg-secondary/30 border-border/50 text-sm"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">To</Label>
              <Input
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(e) => setToDate(e.target.value)}
                className="w-40 h-9 bg-secondary/30 border-border/50 text-sm"
              />
            </div>

            <div className="space-y-1 flex-1 min-w-48">
              <Label className="text-[11px] text-muted-foreground">Symbol</Label>
              <Input
                placeholder="Search by symbol..."
                value={searchSymbol}
                onChange={(e) => setSearchSymbol(e.target.value)}
                className="w-full h-9 bg-secondary/30 border-border/50 text-sm"
              />
            </div>

            {(fromDate || toDate || searchSymbol || filterType !== "all") && (
              <Button
                variant="ghost"
                size="sm"
                className="h-9 text-xs text-muted-foreground"
                onClick={() => {
                  setFilterType("all");
                  setSearchSymbol("");
                  setFromDate("");
                  setToDate("");
                }}
              >
                Clear
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {filteredTransactions.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-muted-foreground text-sm">No transactions found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/20 bg-secondary/10">
                    <th className="px-6 py-3 text-left font-semibold text-muted-foreground">
                      Type
                    </th>
                    <th className="px-6 py-3 text-left font-semibold text-muted-foreground">
                      Symbol
                    </th>
                    <th className="px-6 py-3 text-left font-semibold text-muted-foreground">
                      Amount
                    </th>
                    <th className="px-6 py-3 text-left font-semibold text-muted-foreground">
                      Note
                    </th>
                    <th className="px-6 py-3 text-left font-semibold text-muted-foreground">
                      Date
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTransactions.map((tx: any, idx: number) => (
                    <tr
                      key={idx}
                      className="border-b border-border/10 hover:bg-secondary/10 transition-colors"
                    >
                      <td className="px-6 py-4">
                        <Badge
                          variant={tx.type === "credit" ? "default" : "secondary"}
                          className={`flex items-center gap-1 w-fit ${
                            tx.type === "credit"
                              ? "bg-neon-green/20 text-neon-green border-neon-green/30"
                              : "bg-red-500/20 text-red-400 border-red-500/30"
                          }`}
                        >
                          {tx.type === "credit" ? (
                            <ArrowDownLeft className="w-3 h-3" />
                          ) : (
                            <ArrowUpRight className="w-3 h-3" />
                          )}
                          {tx.type.charAt(0).toUpperCase() + tx.type.slice(1)}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 font-mono font-semibold text-foreground">
                        {tx.symbol}
                      </td>
                      <td className="px-6 py-4">
                        <p
                          className={`font-mono font-semibold ${
                            tx.type === "credit"
                              ? "text-neon-green"
                              : "text-red-400"
                          }`}
                        >
                          {tx.type === "credit" ? "+" : "-"}
                          {parseFloat(tx.amount).toLocaleString(undefined, {
                            maximumFractionDigits: 8,
                          })}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-muted-foreground text-xs max-w-xs truncate">
                        {tx.note || "-"}
                      </td>
                      <td className="px-6 py-4 text-muted-foreground text-xs">
                        {new Date(tx.createdAt).toLocaleDateString(undefined, {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
