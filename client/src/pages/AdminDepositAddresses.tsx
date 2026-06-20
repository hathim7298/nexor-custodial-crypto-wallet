import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import {
  ArrowLeft,
  Shield,
  Loader2,
  MapPin,
  AlertTriangle,
  Save,
  Trash2,
  Link2,
  Plus,
} from "lucide-react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { CHAIN_REGISTRY, getChainById } from "@/lib/chainRegistry";
import AdminNav from "@/components/AdminNav";

const EVM_CHAINS = CHAIN_REGISTRY.filter((c) => c.type === "evm");
const EVM_ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;

// Mirrors the server's EVM_CHAIN_IDS enum so chain ids passed to admin
// mutations match the expected union type.
const EVM_CHAIN_IDS = ["eth", "bnb", "matic", "avax", "arb", "op", "base"] as const;
type EvmChainId = (typeof EVM_CHAIN_IDS)[number];

export default function AdminDepositAddresses() {
  const { user, isAuthenticated, loading } = useAuth();
  const [, navigate] = useLocation();

  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selectedChain, setSelectedChain] = useState<string>("");
  const [address, setAddress] = useState("");

  // Linked-wallet form (additive, multiple per user)
  const [lwUserId, setLwUserId] = useState<string>("");
  const [lwChain, setLwChain] = useState<string>("");
  const [lwToken, setLwToken] = useState("");
  const [lwAddress, setLwAddress] = useState("");
  const [lwLabel, setLwLabel] = useState("");
  const [lwDescription, setLwDescription] = useState("");

  const enabled = isAuthenticated && user?.role === "admin";

  const usersQuery = trpc.admin.listUsers.useQuery(undefined, { enabled });
  const overridesQuery = trpc.admin.listDepositAddresses.useQuery(undefined, {
    enabled,
  });

  const setMutation = trpc.admin.setDepositAddress.useMutation({
    onSuccess: () => {
      toast.success("Deposit address assigned");
      overridesQuery.refetch();
      setAddress("");
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteMutation = trpc.admin.deleteDepositAddress.useMutation({
    onSuccess: () => {
      toast.success("Deposit address cleared");
      overridesQuery.refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const linkedWalletsQuery = trpc.admin.listLinkedWallets.useQuery(undefined, {
    enabled,
  });

  const createLinkedMutation = trpc.admin.createLinkedWallet.useMutation({
    onSuccess: () => {
      toast.success("Linked wallet created");
      linkedWalletsQuery.refetch();
      setLwAddress("");
      setLwLabel("");
      setLwDescription("");
      setLwToken("");
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteLinkedMutation = trpc.admin.deleteLinkedWallet.useMutation({
    onSuccess: () => {
      toast.success("Linked wallet removed");
      linkedWalletsQuery.refetch();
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

  const addressValid = EVM_ADDRESS_RE.test(address.trim());
  const lwAddressValid = EVM_ADDRESS_RE.test(lwAddress.trim());

  function handleAssign() {
    if (!selectedUserId || !selectedChain || !address) {
      toast.error("Please fill all fields");
      return;
    }
    if (!addressValid) {
      toast.error("Enter a valid EVM address (0x + 40 hex characters)");
      return;
    }
    setMutation.mutate({
      userId: parseInt(selectedUserId),
      chainId: selectedChain as EvmChainId,
      address: address.trim(),
    });
  }

  function handleCreateLinked() {
    if (!lwUserId || !lwChain || !lwAddress || !lwLabel.trim()) {
      toast.error("User, chain, address and label are required");
      return;
    }
    if (!lwAddressValid) {
      toast.error("Enter a valid EVM address (0x + 40 hex characters)");
      return;
    }
    createLinkedMutation.mutate({
      userId: parseInt(lwUserId),
      chainId: lwChain as EvmChainId,
      tokenSymbol: lwToken.trim() || undefined,
      address: lwAddress.trim(),
      label: lwLabel.trim(),
      description: lwDescription.trim() || undefined,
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
          <h1 className="text-2xl font-bold gradient-text">Deposit &amp; Linked Wallets</h1>
        </div>

        <AdminNav />

        {/* Safety notice */}
        <Card className="bg-amber-500/10 border-amber-500/30">
          <CardContent className="p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <p className="text-sm text-amber-200/90">
              Assigning a deposit address overrides the address the user's wallet
              derives from their own seed phrase. Any funds the user receives at
              this address go to whoever controls its private key. Double-check
              every address — a mistake here cannot be reversed.
            </p>
          </CardContent>
        </Card>

        {/* Assign / Update */}
        <Card className="bg-card/80 backdrop-blur-xl border-border/50">
          <CardHeader>
            <CardTitle className="text-lg text-foreground flex items-center gap-2">
              <MapPin className="w-5 h-5 text-neon-cyan" />
              Assign / Update Deposit Address
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label className="text-muted-foreground">User</Label>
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
                <Label className="text-muted-foreground">Chain (EVM)</Label>
                <Select value={selectedChain} onValueChange={setSelectedChain}>
                  <SelectTrigger className="bg-input/50 border-border/50">
                    <SelectValue placeholder="Choose a chain..." />
                  </SelectTrigger>
                  <SelectContent>
                    {EVM_CHAINS.map((chain) => (
                      <SelectItem key={chain.id} value={chain.id}>
                        {chain.icon} {chain.name} ({chain.symbol})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2 lg:col-span-2">
                <Label className="text-muted-foreground">Deposit Address</Label>
                <Input
                  placeholder="0x..."
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="bg-input/50 border-border/50 font-mono"
                />
                {address && !addressValid && (
                  <p className="text-xs text-destructive">
                    Must be a valid EVM address (0x followed by 40 hex characters).
                  </p>
                )}
              </div>
            </div>

            <div className="mt-4">
              <Button
                onClick={handleAssign}
                disabled={
                  setMutation.isPending ||
                  !selectedUserId ||
                  !selectedChain ||
                  !addressValid
                }
                className="bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold hover:opacity-90"
              >
                {setMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-1" /> Assign Address
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Current overrides */}
        <Card className="bg-card/80 backdrop-blur-xl border-border/50">
          <CardHeader>
            <CardTitle className="text-lg text-foreground flex items-center gap-2">
              <MapPin className="w-5 h-5 text-neon-green" />
              Current Assigned Addresses
            </CardTitle>
          </CardHeader>
          <CardContent>
            {overridesQuery.isLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-neon-cyan" />
              </div>
            ) : !overridesQuery.data?.length ? (
              <p className="text-center text-muted-foreground py-8">
                No deposit addresses assigned yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border/30">
                      <TableHead className="text-muted-foreground">User</TableHead>
                      <TableHead className="text-muted-foreground">Chain</TableHead>
                      <TableHead className="text-muted-foreground">Address</TableHead>
                      <TableHead className="text-muted-foreground">Updated</TableHead>
                      <TableHead className="text-right text-muted-foreground">
                        Action
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {overridesQuery.data.map((row) => {
                      const chain = getChainById(row.chainId);
                      return (
                        <TableRow key={row.id} className="border-border/20">
                          <TableCell className="text-foreground">
                            {row.userName || row.userEmail || `User #${row.userId}`}
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary">
                              {chain ? `${chain.name} (${chain.symbol})` : row.chainId}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-mono text-xs text-foreground break-all">
                            {row.address}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {new Date(row.updatedAt).toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                deleteMutation.mutate({
                                  userId: row.userId,
                                  chainId: row.chainId as EvmChainId,
                                })
                              }
                              disabled={deleteMutation.isPending}
                              className="text-destructive hover:text-destructive/80"
                            >
                              <Trash2 className="w-3.5 h-3.5 mr-1" /> Clear
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Add Linked Wallet */}
        <Card className="bg-card/80 backdrop-blur-xl border-border/50">
          <CardHeader>
            <CardTitle className="text-lg text-foreground flex items-center gap-2">
              <Link2 className="w-5 h-5 text-neon-cyan" />
              Add Linked Wallet
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Linked wallets are additional, separately-labeled receive-only
              wallets shown to the user alongside their normal addresses. Unlike a
              deposit-address override, multiple can be added per user and none
              replace the user's existing addresses. They are platform-assigned
              and shown to the user as "not from your seed".
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label className="text-muted-foreground">User</Label>
                <Select value={lwUserId} onValueChange={setLwUserId}>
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
                <Label className="text-muted-foreground">Chain (EVM)</Label>
                <Select value={lwChain} onValueChange={setLwChain}>
                  <SelectTrigger className="bg-input/50 border-border/50">
                    <SelectValue placeholder="Choose a chain..." />
                  </SelectTrigger>
                  <SelectContent>
                    {EVM_CHAINS.map((chain) => (
                      <SelectItem key={chain.id} value={chain.id}>
                        {chain.icon} {chain.name} ({chain.symbol})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-muted-foreground">Token (optional)</Label>
                <Input
                  placeholder="e.g. USDC"
                  value={lwToken}
                  onChange={(e) => setLwToken(e.target.value)}
                  className="bg-input/50 border-border/50"
                  maxLength={16}
                />
              </div>

              <div className="space-y-2">
                <Label className="text-muted-foreground">Label</Label>
                <Input
                  placeholder="e.g. Linked USDC Settlement Wallet"
                  value={lwLabel}
                  onChange={(e) => setLwLabel(e.target.value)}
                  className="bg-input/50 border-border/50"
                  maxLength={128}
                />
              </div>

              <div className="space-y-2 lg:col-span-2">
                <Label className="text-muted-foreground">Address</Label>
                <Input
                  placeholder="0x..."
                  value={lwAddress}
                  onChange={(e) => setLwAddress(e.target.value)}
                  className="bg-input/50 border-border/50 font-mono"
                />
                {lwAddress && !lwAddressValid && (
                  <p className="text-xs text-destructive">
                    Must be a valid EVM address (0x followed by 40 hex characters).
                  </p>
                )}
              </div>

              <div className="space-y-2 lg:col-span-2">
                <Label className="text-muted-foreground">
                  Description (optional)
                </Label>
                <Textarea
                  placeholder="Shown to the user on the wallet card..."
                  value={lwDescription}
                  onChange={(e) => setLwDescription(e.target.value)}
                  className="bg-input/50 border-border/50 min-h-[80px]"
                  maxLength={1000}
                />
              </div>
            </div>

            <Button
              onClick={handleCreateLinked}
              disabled={
                createLinkedMutation.isPending ||
                !lwUserId ||
                !lwChain ||
                !lwLabel.trim() ||
                !lwAddressValid
              }
              className="bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold hover:opacity-90"
            >
              {createLinkedMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Plus className="w-4 h-4 mr-1" /> Add Linked Wallet
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Current linked wallets */}
        <Card className="bg-card/80 backdrop-blur-xl border-border/50">
          <CardHeader>
            <CardTitle className="text-lg text-foreground flex items-center gap-2">
              <Link2 className="w-5 h-5 text-neon-green" />
              Current Linked Wallets
            </CardTitle>
          </CardHeader>
          <CardContent>
            {linkedWalletsQuery.isLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-neon-cyan" />
              </div>
            ) : !linkedWalletsQuery.data?.length ? (
              <p className="text-center text-muted-foreground py-8">
                No linked wallets created yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border/30">
                      <TableHead className="text-muted-foreground">User</TableHead>
                      <TableHead className="text-muted-foreground">Label</TableHead>
                      <TableHead className="text-muted-foreground">
                        Chain / Token
                      </TableHead>
                      <TableHead className="text-muted-foreground">Address</TableHead>
                      <TableHead className="text-right text-muted-foreground">
                        Action
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {linkedWalletsQuery.data.map((row) => {
                      const chain = getChainById(row.chainId);
                      return (
                        <TableRow key={row.id} className="border-border/20">
                          <TableCell className="text-foreground">
                            {row.userName || row.userEmail || `User #${row.userId}`}
                          </TableCell>
                          <TableCell className="text-foreground">
                            {row.label}
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary">
                              {(row.tokenSymbol ? row.tokenSymbol + " · " : "") +
                                (chain ? chain.name : row.chainId)}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-mono text-xs text-foreground break-all">
                            {row.address}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                deleteLinkedMutation.mutate({ id: row.id })
                              }
                              disabled={deleteLinkedMutation.isPending}
                              className="text-destructive hover:text-destructive/80"
                            >
                              <Trash2 className="w-3.5 h-3.5 mr-1" /> Delete
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
