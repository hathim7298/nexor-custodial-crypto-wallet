import { useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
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
import { useState } from "react";

export default function TransactionHistory() {
  const [filterType, setFilterType] = useState<"all" | "credit" | "debit">("all");
  const [searchSymbol, setSearchSymbol] = useState("");

  const transactionsQuery = trpc.balance.myTransactions.useQuery();
  const transactions = transactionsQuery.data || [];

  const filteredTransactions = useMemo(() => {
    return transactions
      .filter((t: any) => filterType === "all" || t.type === filterType)
      .filter((t: any) =>
        searchSymbol === "" || t.symbol.toLowerCase().includes(searchSymbol.toLowerCase())
      )
      .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [transactions, filterType, searchSymbol]);

  const stats = useMemo(() => {
    const credits = transactions
      .filter((t: any) => t.type === "credit")
      .reduce((sum: number, t: any) => sum + parseFloat(t.amount), 0);
    const debits = transactions
      .filter((t: any) => t.type === "debit")
      .reduce((sum: number, t: any) => sum + parseFloat(t.amount), 0);
    return { credits, debits };
  }, [transactions]);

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
                  ${stats.credits.toLocaleString(undefined, { maximumFractionDigits: 2 })}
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
                  ${stats.debits.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                </p>
              </div>
              <ArrowUpRight className="w-8 h-8 text-red-500/30" />
            </div>
          </CardContent>
        </Card>
      </div>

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
            >
              <Download className="w-3.5 h-3.5 mr-1" /> Export
            </Button>
          </div>

          {/* Filters */}
          <div className="flex gap-3 flex-wrap">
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

            <Input
              placeholder="Search by symbol..."
              value={searchSymbol}
              onChange={(e) => setSearchSymbol(e.target.value)}
              className="flex-1 min-w-48 h-9 bg-secondary/30 border-border/50 text-sm"
            />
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
