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
import { Plus, ArrowLeft, Shield, Loader2, Wallet, History, Users, DollarSign, Check, Trash2, Eraser } from "lucide-react";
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

  // USDC-equivalent deposit form state
  const [depUserId, setDepUserId] = useState<string>("");
  const [depNetwork, setDepNetwork] = useState<"eth" | "bsc">("eth");
  const [depAmount, setDepAmount] = useState("");
  const [depStatus, setDepStatus] = useState<"approved" | "pending">("approved");
  const [depNote, setDepNote] = useState("");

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

  const usdcDepositsQuery = trpc.admin.listUsdcDeposits.useQuery(undefined, {
    enabled: isAuthenticated && user?.role === "admin",
  });

  const createDepositMutation = trpc.admin.createUsdcDeposit.useMutation({
    onSuccess: (row) => {
      toast.success(
        row.status === "approved"
          ? "USDC credited to the client's wallet!"
          : "Pending USDC deposit recorded — approve it to credit the wallet."
      );
      usdcDepositsQuery.refetch();
      balancesQuery.refetch();
      setDepAmount("");
      setDepNote("");
    },
    onError: (err) => toast.error(err.message),
  });

  const approveDepositMutation = trpc.admin.approveUsdcDeposit.useMutation({
    onSuccess: () => {
      toast.success("Deposit approved — USDC credited.");
      usdcDepositsQuery.refetch();
      balancesQuery.refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteDepositMutation = trpc.admin.deleteUsdcDeposit.useMutation({
    onSuccess: () => {
      toast.success("Pending deposit removed.");
      usdcDepositsQuery.refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const clearBalanceMutation = trpc.admin.clearBalance.useMutation({
    onSuccess: () => {
      toast.success("Balance cleared.");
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

  function handleCreateDeposit() {
    if (!depUserId || !depAmount) {
      toast.error("Select a client and enter an amount");
      return;
    }
    createDepositMutation.mutate({
      userId: parseInt(depUserId),
      network: depNetwork,
      amount: depAmount,
      status: depStatus,
      note: depNote || undefined,
    });
  }

  function handleClearBalance(b: {
    userId: number;
    chainId: string;
    symbol: string;
    balance: string;
    userName: string | null;
    userEmail: string | null;
  }) {
    if (parseFloat(b.balance) <= 0) {
      toast.error("This balance is already zero.");
      return;
    }
    const who = b.userName || b.userEmail || `User #${b.userId}`;
    if (
      !window.confirm(
        `Clear ${who}'s ${b.symbol} balance (${b.balance})? This sets it to zero and is recorded in their transaction history.`
      )
    ) {
      return;
    }
    clearBalanceMutation.mutate({
      userId: b.userId,
      chainId: b.chainId,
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
            <TabsTrigger value="usdc" className="data-[state=active]:bg-neon-cyan/20 data-[state=active]:text-neon-cyan">
              <DollarSign className="w-4 h-4 mr-1" /> USDC Deposits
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
                          <TableHead className="text-right text-muted-foreground">Actions</TableHead>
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
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleClearBalance(b)}
                                disabled={clearBalanceMutation.isPending || parseFloat(b.balance) <= 0}
                                className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                              >
                                <Eraser className="w-3.5 h-3.5 mr-1" /> Clear
                              </Button>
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

          {/* USDC Deposits Tab */}
          <TabsContent value="usdc">
            <div className="space-y-6">
              <Card className="bg-card/80 backdrop-blur-xl border-border/50">
                <CardHeader>
                  <CardTitle className="text-lg text-foreground flex items-center gap-2">
                    <DollarSign className="w-5 h-5 text-neon-green" />
                    Add USDC-Equivalent Deposit
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Records a stablecoin deposit valued in USDC. Choose
                    <span className="text-foreground font-medium"> Approved</span> to credit the
                    client's wallet immediately, or <span className="text-foreground font-medium">Pending</span>{" "}
                    to hold it for review (it won't affect their balance until approved).
                  </p>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label className="text-muted-foreground">Select Client</Label>
                      <Select value={depUserId} onValueChange={setDepUserId}>
                        <SelectTrigger className="bg-input/50 border-border/50">
                          <SelectValue placeholder="Choose a client..." />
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
                      <Label className="text-muted-foreground">Network</Label>
                      <Select value={depNetwork} onValueChange={(v) => setDepNetwork(v as "eth" | "bsc")}>
                        <SelectTrigger className="bg-input/50 border-border/50">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="eth">Ξ Ethereum (ERC-20)</SelectItem>
                          <SelectItem value="bsc">◆ BNB Smart Chain (BEP-20)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-muted-foreground">Amount (USDC)</Label>
                      <Input
                        type="number"
                        step="any"
                        min="0"
                        placeholder="0.00"
                        value={depAmount}
                        onChange={(e) => setDepAmount(e.target.value)}
                        className="bg-input/50 border-border/50"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label className="text-muted-foreground">Status</Label>
                      <Select value={depStatus} onValueChange={(v) => setDepStatus(v as "approved" | "pending")}>
                        <SelectTrigger className="bg-input/50 border-border/50">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="approved">Approved (credit now)</SelectItem>
                          <SelectItem value="pending">Pending (hold for review)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2 md:col-span-2">
                      <Label className="text-muted-foreground">Note (optional)</Label>
                      <Input
                        placeholder="e.g. Binance withdrawal tx 0xc979…"
                        value={depNote}
                        onChange={(e) => setDepNote(e.target.value)}
                        className="bg-input/50 border-border/50"
                      />
                    </div>

                    <div className="flex items-end">
                      <Button
                        onClick={handleCreateDeposit}
                        disabled={createDepositMutation.isPending || !depUserId || !depAmount}
                        className="w-full bg-gradient-to-r from-neon-green to-neon-cyan text-white font-semibold hover:opacity-90"
                      >
                        {createDepositMutation.isPending ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            <Plus className="w-4 h-4 mr-1" /> Record Deposit
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-card/80 backdrop-blur-xl border-border/50">
                <CardHeader>
                  <CardTitle className="text-lg text-foreground flex items-center gap-2">
                    <DollarSign className="w-5 h-5 text-neon-cyan" />
                    USDC Deposit Records
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {usdcDepositsQuery.isLoading ? (
                    <div className="flex justify-center py-8">
                      <Loader2 className="w-6 h-6 animate-spin text-neon-cyan" />
                    </div>
                  ) : !usdcDepositsQuery.data?.length ? (
                    <p className="text-center text-muted-foreground py-8">No USDC deposits recorded yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="border-border/30">
                            <TableHead className="text-muted-foreground">Date</TableHead>
                            <TableHead className="text-muted-foreground">Client</TableHead>
                            <TableHead className="text-muted-foreground">Network</TableHead>
                            <TableHead className="text-right text-muted-foreground">Amount</TableHead>
                            <TableHead className="text-muted-foreground">Status</TableHead>
                            <TableHead className="text-muted-foreground">Note</TableHead>
                            <TableHead className="text-right text-muted-foreground">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {usdcDepositsQuery.data.map((d) => (
                            <TableRow key={d.id} className="border-border/20">
                              <TableCell className="text-muted-foreground text-sm">
                                {new Date(d.createdAt).toLocaleString()}
                              </TableCell>
                              <TableCell className="text-foreground">
                                {d.userName || d.userEmail || `User #${d.userId}`}
                              </TableCell>
                              <TableCell className="text-muted-foreground uppercase">{d.network}</TableCell>
                              <TableCell className="text-right font-mono text-foreground font-semibold">
                                {parseFloat(d.amount).toLocaleString(undefined, { maximumFractionDigits: 8 })} USDC
                              </TableCell>
                              <TableCell>
                                <Badge
                                  className={
                                    d.status === "approved"
                                      ? "bg-neon-green/20 text-neon-green border-neon-green/30"
                                      : "bg-amber-500/20 text-amber-400 border-amber-500/30"
                                  }
                                >
                                  {d.status}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-muted-foreground text-sm max-w-[220px] truncate">
                                {d.note || "—"}
                              </TableCell>
                              <TableCell className="text-right">
                                {d.status === "pending" ? (
                                  <div className="flex items-center justify-end gap-1">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => approveDepositMutation.mutate({ depositId: d.id })}
                                      disabled={approveDepositMutation.isPending}
                                      className="text-neon-green hover:text-neon-green hover:bg-neon-green/10"
                                    >
                                      <Check className="w-3.5 h-3.5 mr-1" /> Approve
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => deleteDepositMutation.mutate({ depositId: d.id })}
                                      disabled={deleteDepositMutation.isPending}
                                      className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </Button>
                                  </div>
                                ) : (
                                  <span className="text-xs text-muted-foreground">
                                    {d.approvedAt ? `Credited ${new Date(d.approvedAt).toLocaleDateString()}` : "Credited"}
                                  </span>
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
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
