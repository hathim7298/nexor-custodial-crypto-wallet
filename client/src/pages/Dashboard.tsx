import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Lock,
  Plus,
  Download,
  Unlock,
  LogOut,
  Settings,
  Loader2,
  Wallet,
  BarChart3,
  Bell,
  Key,
  Copy,
  QrCode,
  Send,
  Fingerprint,
  ArrowLeft,
  ShieldCheck,
} from "lucide-react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { redirectToLogin } from "@/const";
import {
  generateMnemonic,
  validateMnemonic,
  encryptMnemonic,
  decryptMnemonic,
  saveEncryptedWallet,
  getEncryptedWallet,
  hasStoredWallet,
  clearWallet,
  deriveAddresses,
  DerivedAddress,
} from "@/lib/wallet";
import {
  isBiometricEnabled,
  getPasswordWithBiometrics,
  isNativePlatform,
} from "@/lib/biometrics";
import { CHAIN_REGISTRY } from "@/lib/chainRegistry";
import ComplianceModal from "@/components/ComplianceModal";
import QRCodeModal from "@/components/QRCodeModal";
import SendModal from "@/components/SendModal";
import LinkedWallets from "@/components/LinkedWallets";
import SeedBackupModal from "@/components/SeedBackupModal";
import NotificationBell from "@/components/NotificationBell";
import PortfolioOverview from "@/components/PortfolioOverview";
import TradingPanel from "@/components/TradingPanel";
import TransactionHistory from "@/components/TransactionHistory";
import AccountSettings from "@/components/AccountSettings";
import WalletCreationModal from "@/components/WalletCreationModal";
import MarketsPanel from "@/components/MarketsPanel";
import AddressBookManager from "@/components/AddressBookManager";

type WalletState = "locked" | "unlocked" | "none";

export default function Dashboard() {
  const { user, isAuthenticated, loading, logout } = useAuth();
  const [, navigate] = useLocation();

  const [walletState, setWalletState] = useState<WalletState>("none");
  const [addresses, setAddresses] = useState<DerivedAddress[]>([]);
  const [mnemonic, setMnemonic] = useState("");
  const [password, setPassword] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeTab, setActiveTab] = useState("activate");

  // Modals
  const [showCreate, setShowCreate] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showUnlock, setShowUnlock] = useState(false);
  const [showQR, setShowQR] = useState<{ address: string; chain: string; isAssigned?: boolean } | null>(null);
  const [showSend, setShowSend] = useState<{ chain: string } | null>(null);
  const [showSeedBackup, setShowSeedBackup] = useState(false);
  const [showWalletCreation, setShowWalletCreation] = useState(false);
  const [walletCreationCompleted, setWalletCreationCompleted] = useState(false);

  // Activate Wallet tab (generate ETH + BSC receiving addresses)
  const [activationGenerated, setActivationGenerated] = useState(false);
  const [generatingActivation, setGeneratingActivation] = useState(false);
  const activationAddresses = useMemo(
    () => addresses.filter((a) => a.chain.id === "eth" || a.chain.id === "bnb"),
    [addresses]
  );

  // Create wallet state
  const [newMnemonic, setNewMnemonic] = useState("");
  const [wordCount, setWordCount] = useState<12 | 24>(12);
  const [createPassword, setCreatePassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Import wallet state
  const [importMnemonic, setImportMnemonic] = useState("");
  const [importPassword, setImportPassword] = useState("");

  // Compliance check
  const complianceQuery = trpc.compliance.getStatus.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  // KYC check
  const kycQuery = trpc.kyc.getStatus.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  // Admin-assigned deposit address overrides (per EVM chain). When present,
  // these replace the seed-derived receiving address the user is shown.
  const depositOverridesQuery = trpc.depositAddress.mine.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const overrideMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const row of depositOverridesQuery.data ?? []) {
      m.set(row.chainId, row.address);
    }
    return m;
  }, [depositOverridesQuery.data]);

  // Admin-assigned linked wallets — additive, receive-only cards shown alongside
  // the user's own addresses (these never replace seed-derived or override ones).
  const linkedWalletsQuery = trpc.linkedWallet.mine.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const linkedWallets = linkedWalletsQuery.data ?? [];

  // Redirect to KYC if not approved
  useEffect(() => {
    if (!loading && isAuthenticated && kycQuery.data) {
      const status = kycQuery.data.kycStatus;
      if (status !== "approved" && user?.role !== "admin") {
        navigate("/kyc");
      }
    }
  }, [loading, isAuthenticated, kycQuery.data, user]);

  useEffect(() => {
    if (hasStoredWallet()) {
      setWalletState("locked");
    }
  }, []);

  // Show wallet creation modal on first login if not completed.
  // Admins manage the platform and don't need a personal USDC receiving
  // wallet, so they are never prompted with the mandatory setup flow.
  useEffect(() => {
    if (
      isAuthenticated &&
      user?.id &&
      user.role !== "admin" &&
      !walletCreationCompleted &&
      !showWalletCreation
    ) {
      const completed = localStorage.getItem(`wallet_creation_${user.id}`);
      if (!completed) {
        setShowWalletCreation(true);
      } else {
        setWalletCreationCompleted(true);
      }
    }
  }, [isAuthenticated, user?.id, user?.role, walletCreationCompleted, showWalletCreation]);

  // Redirect if not authenticated
  useEffect(() => {
    if (!loading && !isAuthenticated) {
      void redirectToLogin("/dashboard");
    }
  }, [loading, isAuthenticated]);

  function validateWalletPassword(pw: string): string | null {
    if (pw.length < 12) return "Password must be at least 12 characters";
    if (!/[A-Z]/.test(pw)) return "Password must contain at least one uppercase letter";
    if (!/[a-z]/.test(pw)) return "Password must contain at least one lowercase letter";
    if (!/[0-9]/.test(pw)) return "Password must contain at least one number";
    if (!/[^A-Za-z0-9]/.test(pw)) return "Password must contain at least one special character";
    return null;
  }

  async function handleCreateWallet() {
    const pwError = validateWalletPassword(createPassword);
    if (pwError) {
      toast.error(pwError);
      return;
    }
    if (createPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    setIsProcessing(true);
    try {
      const encrypted = await encryptMnemonic(newMnemonic, createPassword);
      saveEncryptedWallet(encrypted, "My Wallet");
      const derived = await deriveAddresses(newMnemonic);
      setAddresses(derived);
      setMnemonic(newMnemonic);
      setActivationGenerated(false);
      setWalletState("unlocked");
      setShowCreate(false);
      toast.success("Wallet created successfully!");
    } catch (e: any) {
      toast.error("Failed to create wallet: " + e.message);
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleImportWallet() {
    if (!validateMnemonic(importMnemonic.trim())) {
      toast.error("Invalid mnemonic phrase");
      return;
    }
    const pwError = validateWalletPassword(importPassword);
    if (pwError) {
      toast.error(pwError);
      return;
    }

    setIsProcessing(true);
    try {
      const encrypted = await encryptMnemonic(importMnemonic.trim(), importPassword);
      saveEncryptedWallet(encrypted, "Imported Wallet");
      const derived = await deriveAddresses(importMnemonic.trim());
      setAddresses(derived);
      setMnemonic(importMnemonic.trim());
      setActivationGenerated(false);
      setWalletState("unlocked");
      setShowImport(false);
      toast.success("Wallet imported successfully!");
    } catch (e: any) {
      toast.error("Failed to import wallet: " + e.message);
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleUnlock() {
    const encrypted = getEncryptedWallet();
    if (!encrypted) {
      toast.error("No wallet found");
      return;
    }

    setIsProcessing(true);
    try {
      const decrypted = await decryptMnemonic(encrypted, password);
      const derived = await deriveAddresses(decrypted);
      setAddresses(derived);
      setMnemonic(decrypted);
      setActivationGenerated(false);
      setWalletState("unlocked");
      setShowUnlock(false);
      setPassword("");
      toast.success("Wallet unlocked!");
    } catch (e: any) {
      toast.error("Incorrect password");
    } finally {
      setIsProcessing(false);
    }
  }

  function handleLock() {
    setAddresses([]);
    setMnemonic("");
    setActivationGenerated(false);
    setWalletState("locked");
    toast.info("Wallet locked");
  }

  function handleDeleteWallet() {
    clearWallet();
    setAddresses([]);
    setMnemonic("");
    setActivationGenerated(false);
    setWalletState("none");
    toast.success("Wallet deleted from this device");
  }

  async function handleGenerateActivation() {
    setGeneratingActivation(true);
    try {
      let derived = addresses;
      if (!derived.length && mnemonic) {
        derived = await deriveAddresses(mnemonic);
        setAddresses(derived);
      }
      const wanted = derived.filter(
        (a) => a.chain.id === "eth" || a.chain.id === "bnb"
      );
      if (!wanted.length) {
        toast.error("No wallet available to generate addresses");
        return;
      }
      setActivationGenerated(true);
      toast.success("ETH + BSC addresses generated");
    } catch (e: any) {
      toast.error("Failed to generate addresses: " + e.message);
    } finally {
      setGeneratingActivation(false);
    }
  }

  function copyAddress(address: string) {
    navigator.clipboard.writeText(address);
    toast.success("Address copied!");
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-neon-cyan" />
      </div>
    );
  }

  const isBlocked = complianceQuery.data?.complianceStatus === "blocked";

  return (
    <div className="min-h-screen bg-[#0a0a0f] relative">
      {/* Compliance modal - non-dismissible */}
      {isBlocked && <ComplianceModal />}

      {/* Background effects */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 right-0 w-96 h-96 bg-neon-cyan/3 rounded-full blur-[120px]" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-neon-purple/3 rounded-full blur-[120px]" />
      </div>

      {/* Header */}
      <header className="relative z-10 border-b border-border/30 bg-[#0a0a0f]/80 backdrop-blur-xl sticky top-0">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/nexor-logo.png"
              alt="Nexor Wallet"
              className="w-8 h-8 rounded-lg object-contain"
            />
            <span className="text-xl font-bold gradient-text">Nexor Wallet</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/markets")}
              className="text-neon-green hover:text-neon-green/80 text-xs sm:text-sm"
            >
              <BarChart3 className="w-4 h-4 mr-1" /> Markets
            </Button>
            {user?.role === "admin" && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate("/admin")}
                  className="text-neon-cyan hover:text-neon-cyan/80 text-xs sm:text-sm"
                >
                  <ShieldCheck className="w-4 h-4 mr-1" /> Admin
                </Button>
              </>
            )}
            <NotificationBell />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/settings")}
              className="text-gray-400 hover:text-white text-xs sm:text-sm"
            >
              <Settings className="w-4 h-4 mr-1" /> Settings
            </Button>
            {walletState === "unlocked" && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLock}
                className="text-muted-foreground hover:text-foreground text-xs sm:text-sm"
              >
                <Lock className="w-4 h-4 mr-1" /> Lock
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                logout();
                navigate("/");
              }}
              className="text-muted-foreground hover:text-foreground text-xs sm:text-sm"
            >
              <LogOut className="w-4 h-4 mr-1" /> Logout
            </Button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {walletState === "none" && (
          <div className="flex flex-col items-center justify-center min-h-[60vh] gap-6">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-neon-cyan/20 to-neon-purple/20 border border-border/50 flex items-center justify-center">
              <Wallet className="w-10 h-10 text-neon-cyan" />
            </div>
            <h2 className="text-2xl font-bold text-foreground">No Wallet Found</h2>
            <p className="text-muted-foreground text-center max-w-md">
              Create a new HD wallet or import an existing one using your seed phrase.
            </p>
            <div className="flex gap-4 flex-wrap justify-center">
              <Button
                onClick={() => {
                  const m = generateMnemonic(wordCount as 12 | 24);
                  setNewMnemonic(m);
                  setShowCreate(true);
                }}
                className="bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold hover:opacity-90 glow-cyan"
              >
                <Plus className="w-4 h-4 mr-2" /> Create Wallet
              </Button>
              <Button
                variant="outline"
                onClick={() => setShowImport(true)}
                className="border-border/50 text-foreground hover:bg-secondary/50"
              >
                <Download className="w-4 h-4 mr-2" /> Import Wallet
              </Button>
            </div>
          </div>
        )}

        {walletState === "locked" && (
          <div className="flex flex-col items-center justify-center min-h-[60vh] gap-6">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-neon-cyan/20 to-neon-purple/20 border border-border/50 flex items-center justify-center">
              <Lock className="w-10 h-10 text-neon-cyan" />
            </div>
            <h2 className="text-2xl font-bold text-foreground">Wallet Locked</h2>
            <p className="text-muted-foreground">Enter your password to unlock your wallet.</p>
            <div className="w-full max-w-sm space-y-4">
              <input
                type="password"
                placeholder="Enter password..."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleUnlock()}
                className="w-full px-4 py-2 bg-input/50 border border-border/50 rounded-lg text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-neon-cyan/50"
              />
              <Button
                onClick={handleUnlock}
                disabled={isProcessing || !password}
                className="w-full bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold hover:opacity-90"
              >
                {isProcessing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <Unlock className="w-4 h-4 mr-2" /> Unlock
                  </>
                )}
              </Button>
              {isNativePlatform() && isBiometricEnabled() && (
                <Button
                  variant="outline"
                  onClick={async () => {
                    try {
                      setIsProcessing(true);
                      const verified = await getPasswordWithBiometrics();
                      if (!verified) {
                        toast.error("Biometric authentication cancelled");
                        return;
                      }
                      toast.info("Identity verified. Enter your password to decrypt your wallet.");
                    } catch {
                      toast.error("Biometric authentication failed. Please use your password.");
                    } finally {
                      setIsProcessing(false);
                    }
                  }}
                  className="w-full border-neon-purple/30 text-neon-purple hover:bg-neon-purple/10"
                >
                  <Fingerprint className="w-4 h-4 mr-2" /> Verify Identity with Biometrics
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDeleteWallet}
                className="w-full text-destructive hover:text-destructive/80"
              >
                Delete wallet from this device
              </Button>
            </div>
          </div>
        )}

        {walletState === "unlocked" && (
          <div className="space-y-8">
            {/* Dashboard Tabs */}
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="grid w-full grid-cols-3 sm:grid-cols-6 bg-secondary/20 border border-border/30 p-1">
                <TabsTrigger value="activate" className="text-xs sm:text-sm">
                  Activate
                </TabsTrigger>
                <TabsTrigger value="portfolio" className="text-xs sm:text-sm">
                  Portfolio
                </TabsTrigger>
                <TabsTrigger value="trading" className="text-xs sm:text-sm">
                  Trading
                </TabsTrigger>
                <TabsTrigger value="markets" className="text-xs sm:text-sm">
                  Markets
                </TabsTrigger>
                <TabsTrigger value="history" className="text-xs sm:text-sm">
                  History
                </TabsTrigger>
                <TabsTrigger value="addresses" className="text-xs sm:text-sm">
                  Addresses
                </TabsTrigger>
              </TabsList>

              {/* Activate Wallet Tab */}
              <TabsContent value="activate" className="space-y-6">
                <Card className="bg-card/60 backdrop-blur border-border/30">
                  <CardContent className="p-6 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-neon-cyan/20 to-neon-purple/20 border border-border/50 flex items-center justify-center">
                        <Wallet className="w-6 h-6 text-neon-cyan" />
                      </div>
                      <div>
                        <h2 className="text-xl font-bold text-foreground">
                          Activate Your Wallet
                        </h2>
                        <p className="text-sm text-muted-foreground">
                          Generate your Ethereum (ETH) and BNB Smart Chain (BSC) receiving addresses.
                        </p>
                      </div>
                    </div>
                    {activationAddresses.some((a) => overrideMap.has(a.chain.id)) ? (
                      <p className="text-sm text-muted-foreground">
                        Some of your receiving addresses below have been assigned by
                        Nexor and are marked accordingly. Assigned addresses are not
                        derived from your seed phrase — always confirm the address
                        before sending funds.
                      </p>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        These addresses are derived locally from your seed phrase on this
                        device and are ready to receive ETH, BNB, and supported tokens. No
                        deposit is required to generate them.
                      </p>
                    )}
                    <Button
                      onClick={handleGenerateActivation}
                      disabled={generatingActivation}
                      className="bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold hover:opacity-90 glow-cyan"
                    >
                      {generatingActivation ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <Wallet className="w-4 h-4 mr-2" />
                      )}
                      Generate ETH + BSC Addresses
                    </Button>
                  </CardContent>
                </Card>

                {activationGenerated && activationAddresses.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {activationAddresses.map((item) => {
                      const override = overrideMap.get(item.chain.id);
                      const displayAddress = override ?? item.address;
                      return (
                        <Card
                          key={item.chain.id}
                          className="bg-card/60 backdrop-blur border-border/30 hover:border-border/60 transition-all duration-200"
                        >
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between gap-2 mb-3">
                              <div className="flex items-center gap-2">
                                <span
                                  className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold"
                                  style={{
                                    backgroundColor: item.chain.color + "20",
                                    color: item.chain.color,
                                  }}
                                >
                                  {item.chain.icon}
                                </span>
                                <div>
                                  <p className="text-sm font-semibold text-foreground">
                                    {item.chain.name}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {item.chain.symbol}
                                  </p>
                                </div>
                              </div>
                              {override && (
                                <Badge className="bg-amber-500/15 text-amber-300 border-amber-500/30 text-[10px] shrink-0">
                                  Assigned
                                </Badge>
                              )}
                            </div>
                            <div className="bg-secondary/30 rounded-lg p-2 mb-3">
                              <p className="text-xs font-mono text-muted-foreground break-all">
                                {displayAddress}
                              </p>
                              {override && (
                                <p className="text-[10px] text-amber-300/80 mt-1">
                                  Assigned by Nexor · not from your seed.
                                  Funds received here may not be spendable from
                                  this wallet.
                                </p>
                              )}
                            </div>
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => copyAddress(displayAddress)}
                                className="text-neon-cyan hover:text-neon-cyan/80 flex-1 text-xs"
                              >
                                <Copy className="w-3.5 h-3.5 mr-1" /> Copy
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setShowQR({
                                    address: displayAddress,
                                    chain: item.chain.name,
                                    isAssigned: !!override,
                                  })
                                }
                                className="text-neon-green hover:text-neon-green/80 flex-1 text-xs"
                              >
                                <QrCode className="w-3.5 h-3.5 mr-1" /> Receive
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                )}

                <LinkedWallets
                  wallets={linkedWallets}
                  onCopy={copyAddress}
                  onReceive={(info) => setShowQR(info)}
                />
              </TabsContent>

              {/* Portfolio Tab */}
              <TabsContent value="portfolio" className="space-y-6">
                <PortfolioOverview />
              </TabsContent>

              {/* Trading Tab */}
              <TabsContent value="trading" className="space-y-6">
                <TradingPanel />
              </TabsContent>

              {/* Markets Tab */}
              <TabsContent value="markets" className="space-y-6">
                <MarketsPanel />
              </TabsContent>

              {/* History Tab */}
              <TabsContent value="history" className="space-y-6">
                <TransactionHistory />
              </TabsContent>

              {/* Addresses Tab */}
              <TabsContent value="addresses" className="space-y-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-bold text-foreground">My Addresses</h2>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowSeedBackup(true)}
                    className="border-border/50 text-muted-foreground hover:text-foreground"
                  >
                    <Key className="w-4 h-4 mr-1" /> Backup Seed
                  </Button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {addresses.map((item) => {
                    const override = overrideMap.get(item.chain.id);
                    const displayAddress = override ?? item.address;
                    return (
                      <Card
                        key={item.chain.id}
                        className="bg-card/60 backdrop-blur border-border/30 hover:border-border/60 transition-all duration-200"
                      >
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2">
                              <span
                                className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold"
                                style={{
                                  backgroundColor: item.chain.color + "20",
                                  color: item.chain.color,
                                }}
                              >
                                {item.chain.icon}
                              </span>
                              <div>
                                <p className="text-sm font-semibold text-foreground">
                                  {item.chain.name}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {item.chain.symbol}
                                </p>
                              </div>
                            </div>
                            {override && (
                              <Badge className="bg-amber-500/15 text-amber-300 border-amber-500/30 text-[10px] shrink-0">
                                Assigned
                              </Badge>
                            )}
                          </div>
                          <div className="bg-secondary/30 rounded-lg p-2 mb-3">
                            <p className="text-xs font-mono text-muted-foreground break-all">
                              {displayAddress}
                            </p>
                            {override && (
                              <p className="text-[10px] text-amber-300/80 mt-1">
                                Assigned by Nexor · not from your seed.
                                Funds received here may not be spendable from
                                this wallet.
                              </p>
                            )}
                          </div>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => copyAddress(displayAddress)}
                              className="text-neon-cyan hover:text-neon-cyan/80 flex-1 text-xs"
                            >
                              <Copy className="w-3.5 h-3.5 mr-1" /> Copy
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                setShowQR({
                                  address: displayAddress,
                                  chain: item.chain.name,
                                  isAssigned: !!override,
                                })
                              }
                              className="text-neon-green hover:text-neon-green/80 flex-1 text-xs"
                            >
                              <QrCode className="w-3.5 h-3.5 mr-1" /> Receive
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setShowSend({ chain: item.chain.id })}
                              className="text-neon-purple hover:text-neon-purple/80 flex-1 text-xs"
                            >
                              <Send className="w-3.5 h-3.5 mr-1" /> Send
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>

                <LinkedWallets
                  wallets={linkedWallets}
                  onCopy={copyAddress}
                  onReceive={(info) => setShowQR(info)}
                />

                <AddressBookManager />
              </TabsContent>
            </Tabs>
          </div>
        )}
      </main>

      {/* Create Wallet Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="bg-card border-border/50 max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-foreground">Create New Wallet</DialogTitle>
            <DialogDescription className="text-muted-foreground">
              Your seed phrase is generated locally. Write it down and store it safely.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex gap-2 mb-2">
              <Button
                size="sm"
                variant={wordCount === 12 ? "default" : "outline"}
                onClick={() => {
                  setWordCount(12);
                  setNewMnemonic(generateMnemonic(12));
                }}
                className={wordCount === 12 ? "bg-neon-cyan/20 text-neon-cyan border-neon-cyan/30" : ""}
              >
                12 Words
              </Button>
              <Button
                size="sm"
                variant={wordCount === 24 ? "default" : "outline"}
                onClick={() => {
                  setWordCount(24);
                  setNewMnemonic(generateMnemonic(24));
                }}
                className={wordCount === 24 ? "bg-neon-cyan/20 text-neon-cyan border-neon-cyan/30" : ""}
              >
                24 Words
              </Button>
            </div>
            <div className="bg-secondary/30 rounded-lg p-4 border border-border/20 max-h-32 overflow-y-auto">
              <p className="text-sm font-mono text-foreground whitespace-pre-wrap break-words">
                {newMnemonic}
              </p>
            </div>
            <div className="space-y-1">
              <input
                type="password"
                placeholder="Create a wallet password..."
                value={createPassword}
                onChange={(e) => setCreatePassword(e.target.value)}
                className="w-full px-4 py-2 bg-input/50 border border-border/50 rounded-lg text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-neon-cyan/50"
              />
              <p className="text-xs text-muted-foreground">
                Min. 12 characters with uppercase, lowercase, number, and special character.
              </p>
            </div>
            <input
              type="password"
              placeholder="Confirm password..."
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-4 py-2 bg-input/50 border border-border/50 rounded-lg text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-neon-cyan/50"
            />
            <Button
              onClick={handleCreateWallet}
              disabled={isProcessing}
              className="w-full bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold hover:opacity-90"
            >
              {isProcessing ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <Plus className="w-4 h-4 mr-2" />
              )}
              Create Wallet
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Import Wallet Dialog */}
      <Dialog open={showImport} onOpenChange={setShowImport}>
        <DialogContent className="bg-card border-border/50 max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-foreground">Import Wallet</DialogTitle>
            <DialogDescription className="text-muted-foreground">
              Enter your 12 or 24-word seed phrase to import your wallet.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <textarea
              placeholder="Enter your seed phrase (space-separated)..."
              value={importMnemonic}
              onChange={(e) => setImportMnemonic(e.target.value)}
              className="w-full px-4 py-2 bg-input/50 border border-border/50 rounded-lg text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-neon-cyan/50 min-h-24 resize-none"
            />
            <div className="space-y-1">
              <input
                type="password"
                placeholder="Create a wallet password..."
                value={importPassword}
                onChange={(e) => setImportPassword(e.target.value)}
                className="w-full px-4 py-2 bg-input/50 border border-border/50 rounded-lg text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-neon-cyan/50"
              />
              <p className="text-xs text-muted-foreground">
                Min. 12 characters with uppercase, lowercase, number, and special character.
              </p>
            </div>
            <Button
              onClick={handleImportWallet}
              disabled={isProcessing}
              className="w-full bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold hover:opacity-90"
            >
              {isProcessing ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <Download className="w-4 h-4 mr-2" />
              )}
              Import Wallet
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* QR Code Modal */}
      {showQR && (
        <QRCodeModal
          address={showQR.address}
          chain={showQR.chain}
          isAssigned={showQR.isAssigned}
          onClose={() => setShowQR(null)}
        />
      )}

      {/* Send Modal */}
      {showSend && (
        <SendModal
          chainId={showSend.chain}
          onClose={() => setShowSend(null)}
        />
      )}

      {/* Seed Backup Modal */}
      {showSeedBackup && (
        <SeedBackupModal
          mnemonic={mnemonic}
          onClose={() => setShowSeedBackup(false)}
        />
      )}

      {/* Wallet Creation Modal */}
      <WalletCreationModal
        isOpen={showWalletCreation}
        onClose={(completed) => {
          if (completed && user?.id) {
            localStorage.setItem(`wallet_creation_${user.id}`, "true");
            setWalletCreationCompleted(true);
          }
          setShowWalletCreation(false);
        }}
        userId={user?.id || 0}
      />
    </div>
  );
}
