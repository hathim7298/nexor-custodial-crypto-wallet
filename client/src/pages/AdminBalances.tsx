import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, ArrowLeft, Shield, Loader2, Wallet, History, Users } from "lucide-react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { CHAIN_REGISTRY } from "@/lib/chainRegistry";
import AdminNav from "@/components/AdminNav";

export default function AdminBalances() {
  const { user, isAuthenticated, loading } = useAuth();
  const [, navigate] = useLocation();

  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selectedChain, setSelectedChain] = useState<string>("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [txUserId, setTxUserId] = useState<string>("");

  const usersQuery = trpc.admin.listUsers.useQuery(undefined, {
    enabled: isAuthenticated && user?.role === "admin",
  });

  const balancesQuery = trpc.admin.allBalances.useQuery(undefined, {
    enabled: isAuthenticated && user?.role === "admin",
  });

  const transactionsQuery = trpc.admin.userTransactions.useQuery(
    { userId: parseInt(txUserId) },
    { enabled: isAuthenticated && user?.role === "admin" && !!txUserId }
  );

  const addBalanceMutation = trpc.admin.addBalance.useMutation({
    onSuccess: () => {
      toast.success("Balance credited successfully!");
      balancesQuery.refetch();
      setAmount("");
      setNote("");
    },
    onError: (err) => toast.error(err.message),
  });

  const debitBalanceMutation = trpc.admin.debitBalance.useMutation({
    onSuccess: () => {
      toast.success("Balance debited successfully!");
      balancesQuery.refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-neon-cyan" />
      </div>
    );
  }

  if (!isAuthenticated || user?.role !== "admin") {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center px-4">
        <Card className="w-full max-w-md bg-card/80 backdrop-blur-xl border-border/50">
          <CardContent className="pt-6 text-center">
            <Shield className="w-12 h-12 text-destructive mx-auto mb-4" />
            <h2 className="text-xl font-bold text-foreground mb-2">Access Denied</h2>
            <p className="text-muted-foreground mb-4">Admin privileges required.</p>
            <Button onClick={() => navigate("/")} variant="outline">Go Home</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const selectedChainInfo = CHAIN_REGISTRY.find(c => c.id === selectedChain);

  function handleAddBalance() {
    if (!selectedUserId || !selectedChain || !amount) {
      toast.error("Please fill all required fields");
      return;
    }
    addBalanceMutation.mutate({
      userId: parseInt(selectedUserId),
      chainId: selectedChain,
      symbol: selectedChainInfo?.symbol || selectedChain.toUpperCase(),
      amount,
      note: note || undefined,
    });
  }

  return (
    <div className="min-h-screen bg-[#0a0a0f] p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/dashboard")}
            className="text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4 mr-1" /> Back to App
          </Button>
          <h1 className="text-2xl font-bold gradient-text">Balance Management</h1>
        </div>

        <AdminNav />

        <Tabs defaultValue="add" className="space-y-6">
          <TabsList className="bg-secondary/30 border border-border/30">
            <TabsTrigger value="add" className="data-[state=active]:bg-neon-cyan/20 data-[state=active]:text-neon-cyan">
              <Plus className="w-4 h-4 mr-1" /> Add Balance
            </TabsTrigger>
            <TabsTrigger value="balances" className="data-[state=active]:bg-neon-cyan/20 data-[state=active]:text-neon-cyan">
              <Wallet className="w-4 h-4 mr-1" /> All Balances
            </TabsTrigger>
            <TabsTrigger value="history" className="data-[state=active]:bg-neon-cyan/20 data-[state=active]:text-neon-cyan">
              <History className="w-4 h-4 mr-1" /> Transaction History
            </TabsTrigger>
          </TabsList>

          {/* Add Balance Tab */}
          <TabsContent value="add">
            <Card className="bg-card/80 backdrop-blur-xl border-border/50">
              <CardHeader>
                <CardTitle className="text-lg text-foreground flex items-center gap-2">
                  <Plus className="w-5 h-5 text-neon-green" />
                  Credit Balance to Customer
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label className="text-muted-foreground">Select User</Label>
                    <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                      <SelectTrigger className="bg-input/50 border-border/50">
                        <SelectValue placeholder="Choose a user..." />
                      </SelectTrigger>
                      <SelectContent>
                        {usersQuery.data?.map((u) => (
                          <SelectItem key={u.id} value={u.id.toString()}>
                            {u.name || u.email || `User #${u.id}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-muted-foreground">Select Chain</Label>
                    <Select value={selectedChain} onValueChange={setSelectedChain}>
                      <SelectTrigger className="bg-input/50 border-border/50">
                        <SelectValue placeholder="Choose a chain..." />
                      </SelectTrigger>
                      <SelectContent>
                        {CHAIN_REGISTRY.map((chain) => (
                          <SelectItem key={chain.id} value={chain.id}>
                            {chain.icon} {chain.name} ({chain.symbol})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-muted-foreground">Amount</Label>
                    <Input
                      type="number"
                      step="any"
                      min="0"
                      placeholder="0.00"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="bg-input/50 border-border/50"
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label className="text-muted-foreground">Note (optional)</Label>
                    <Input
                      placeholder="e.g. Deposit from bank transfer"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      className="bg-input/50 border-border/50"
                    />
                  </div>

                  <div className="flex items-end">
                    <Button
                      onClick={handleAddBalance}
                      disabled={addBalanceMutation.isPending || !selectedUserId || !selectedChain || !amount}
                      className="w-full bg-gradient-to-r from-neon-green to-neon-cyan text-white font-semibold hover:opacity-90"
                    >
                      {addBalanceMutation.isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <Plus className="w-4 h-4 mr-1" /> Credit Balance
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* All Balances Tab */}
          <TabsContent value="balances">
            <Card className="bg-card/80 backdrop-blur-xl border-border/50">
              <CardHeader>
                <CardTitle className="text-lg text-foreground flex items-center gap-2">
                  <Users className="w-5 h-5 text-neon-cyan" />
                  All Customer Balances
                </CardTitle>
              </CardHeader>
              <CardContent>
                {balancesQuery.isLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-neon-cyan" />
                  </div>
                ) : !balancesQuery.data?.length ? (
                  <p className="text-center text-muted-foreground py-8">No balances recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-border/30">
                          <TableHead className="text-muted-foreground">User</TableHead>
                          <TableHead className="text-muted-foreground">Chain</TableHead>
                          <TableHead className="text-muted-foreground">Symbol</TableHead>
                          <TableHead className="text-right text-muted-foreground">Balance</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {balancesQuery.data.map((b) => (
                          <TableRow key={b.balanceId} className="border-border/20">
                            <TableCell className="text-foreground">
                              {b.userName || b.userEmail || `User #${b.userId}`}
                            </TableCell>
                            <TableCell className="text-muted-foreground">{b.chainId}</TableCell>
                            <TableCell>
                              <Badge variant="secondary">{b.symbol}</Badge>
                            </TableCell>
                            <TableCell className="text-right font-mono text-foreground font-semibold">
                              {parseFloat(b.balance).toLocaleString(undefined, { maximumFractionDigits: 8 })}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Transaction History Tab */}
          <TabsContent value="history">
            <Card className="bg-card/80 backdrop-blur-xl border-border/50">
              <CardHeader>
                <CardTitle className="text-lg text-foreground flex items-center gap-2">
                  <History className="w-5 h-5 text-neon-purple" />
                  Transaction History
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-end gap-4">
                  <div className="space-y-2 flex-1">
                    <Label className="text-muted-foreground">Select User</Label>
                    <Select value={txUserId} onValueChange={setTxUserId}>
                      <SelectTrigger className="bg-input/50 border-border/50">
                        <SelectValue placeholder="Choose a user to view history..." />
                      </SelectTrigger>
                      <SelectContent>
                        {usersQuery.data?.map((u) => (
                          <SelectItem key={u.id} value={u.id.toString()}>
                            {u.name || u.email || `User #${u.id}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {txUserId && transactionsQuery.isLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-neon-cyan" />
                  </div>
                ) : txUserId && !transactionsQuery.data?.length ? (
                  <p className="text-center text-muted-foreground py-8">No transactions found for this user.</p>
                ) : txUserId && transactionsQuery.data?.length ? (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-border/30">
                          <TableHead className="text-muted-foreground">Date</TableHead>
                          <TableHead className="text-muted-foreground">Type</TableHead>
                          <TableHead className="text-muted-foreground">Chain</TableHead>
                          <TableHead className="text-right text-muted-foreground">Amount</TableHead>
                          <TableHead className="text-muted-foreground">Note</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {transactionsQuery.data.map((tx) => (
                          <TableRow key={tx.id} className="border-border/20">
                            <TableCell className="text-muted-foreground text-sm">
                              {new Date(tx.createdAt).toLocaleString()}
                            </TableCell>
                            <TableCell>
                              <Badge
                                className={
                                  tx.type === "credit"
                                    ? "bg-neon-green/20 text-neon-green border-neon-green/30"
                                    : "bg-red-500/20 text-red-400 border-red-500/30"
                                }
                              >
                                {tx.type}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-foreground">{tx.symbol}</TableCell>
                            <TableCell className="text-right font-mono text-foreground">
                              {tx.type === "credit" ? "+" : "-"}{parseFloat(tx.amount).toLocaleString(undefined, { maximumFractionDigits: 8 })}
                            </TableCell>
                            <TableCell className="text-muted-foreground text-sm">
                              {tx.note || "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
