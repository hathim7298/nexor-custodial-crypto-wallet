import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle, CheckCircle2, Copy, Check } from "lucide-react";
import { toast } from "sonner";

interface WalletCreationModalProps {
  isOpen: boolean;
  onClose: (completed: boolean) => void;
  userId: number;
}

export default function WalletCreationModal({ isOpen, onClose, userId }: WalletCreationModalProps) {
  const [step, setStep] = useState<"intro" | "bsc" | "eth" | "confirm">("intro");
  const [bscAddress, setBscAddress] = useState("");
  const [ethAddress, setEthAddress] = useState("");
  const [bscError, setBscError] = useState("");
  const [ethError, setEthError] = useState("");
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const validateAddress = (address: string): boolean => {
    return /^0x[a-fA-F0-9]{40}$/.test(address);
  };

  const handleBscSubmit = () => {
    setBscError("");
    if (!bscAddress.trim()) {
      setBscError("BSC address is required");
      return;
    }
    if (!validateAddress(bscAddress)) {
      setBscError("Invalid BSC address format (must be 0x followed by 40 hex characters)");
      return;
    }
    setStep("eth");
  };

  const handleEthSubmit = () => {
    setEthError("");
    if (!ethAddress.trim()) {
      setEthError("ETH address is required");
      return;
    }
    if (!validateAddress(ethAddress)) {
      setEthError("Invalid ETH address format (must be 0x followed by 40 hex characters)");
      return;
    }
    setStep("confirm");
  };

  const handleConfirm = async () => {
    try {
      // Here you would call an API endpoint to save the wallet addresses
      // For now, we'll just close the modal
      console.log("Wallet addresses saved:", { bscAddress, ethAddress });
      toast.success("Wallet created successfully!");
      onClose(true);
    } catch (error: any) {
      toast.error(error.message || "Failed to create wallet");
    }
  };

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-md" onPointerDownOutside={(e) => e.preventDefault()}>
        {step === "intro" && (
          <>
            <DialogHeader>
              <DialogTitle className="text-2xl">Create Your USDC Wallet</DialogTitle>
              <DialogDescription>
                Set up your wallet addresses for BSC and Ethereum networks
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <Card className="border-cyan-500/20 bg-cyan-500/5">
                <CardContent className="pt-6">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="h-5 w-5 text-cyan-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-sm mb-2">This step is mandatory</p>
                      <p className="text-sm text-gray-300">
                        You must configure wallet addresses for both BSC and Ethereum networks to proceed. This ensures your USDC is properly routed to your accounts.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <div className="w-6 h-6 rounded-full bg-cyan-500/20 border border-cyan-500 flex items-center justify-center text-xs">
                    1
                  </div>
                  BSC (Binance Smart Chain)
                </div>
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <div className="w-6 h-6 rounded-full bg-gray-500/20 border border-gray-500 flex items-center justify-center text-xs">
                    2
                  </div>
                  Ethereum (ETH)
                </div>
              </div>

              <Button onClick={() => setStep("bsc")} className="w-full bg-gradient-to-r from-cyan-500 to-purple-500 hover:from-cyan-600 hover:to-purple-600">
                Start Setup
              </Button>
            </div>
          </>
        )}

        {step === "bsc" && (
          <>
            <DialogHeader>
              <DialogTitle>BSC Wallet Address</DialogTitle>
              <DialogDescription>
                Enter your Binance Smart Chain wallet address
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">BSC Address</label>
                <Input
                  placeholder="0x..."
                  value={bscAddress}
                  onChange={(e) => {
                    setBscAddress(e.target.value);
                    setBscError("");
                  }}
                  className="font-mono text-sm"
                />
                {bscError && (
                  <p className="text-red-400 text-sm mt-2 flex items-center gap-1">
                    <AlertCircle className="h-4 w-4" />
                    {bscError}
                  </p>
                )}
              </div>

              <div className="bg-gray-900/50 rounded-lg p-3 text-xs text-gray-400">
                <p className="mb-2 font-semibold">Format:</p>
                <p>Must start with 0x followed by 40 hexadecimal characters</p>
              </div>

              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setStep("intro")} className="flex-1">
                  Back
                </Button>
                <Button onClick={handleBscSubmit} className="flex-1 bg-cyan-500 hover:bg-cyan-600">
                  Continue
                </Button>
              </div>
            </div>
          </>
        )}

        {step === "eth" && (
          <>
            <DialogHeader>
              <DialogTitle>Ethereum Wallet Address</DialogTitle>
              <DialogDescription>
                Enter your Ethereum wallet address
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">ETH Address</label>
                <Input
                  placeholder="0x..."
                  value={ethAddress}
                  onChange={(e) => {
                    setEthAddress(e.target.value);
                    setEthError("");
                  }}
                  className="font-mono text-sm"
                />
                {ethError && (
                  <p className="text-red-400 text-sm mt-2 flex items-center gap-1">
                    <AlertCircle className="h-4 w-4" />
                    {ethError}
                  </p>
                )}
              </div>

              <div className="bg-gray-900/50 rounded-lg p-3 text-xs text-gray-400">
                <p className="mb-2 font-semibold">Format:</p>
                <p>Must start with 0x followed by 40 hexadecimal characters</p>
              </div>

              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setStep("bsc")} className="flex-1">
                  Back
                </Button>
                <Button onClick={handleEthSubmit} className="flex-1 bg-cyan-500 hover:bg-cyan-600">
                  Continue
                </Button>
              </div>
            </div>
          </>
        )}

        {step === "confirm" && (
          <>
            <DialogHeader>
              <DialogTitle>Confirm Wallet Addresses</DialogTitle>
              <DialogDescription>
                Review your wallet configuration
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <Card className="border-green-500/20 bg-green-500/5">
                <CardHeader>
                  <CardTitle className="text-sm flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-400" />
                    BSC Address
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 text-xs bg-gray-900 p-2 rounded font-mono break-all">
                      {bscAddress}
                    </code>
                    <button
                      onClick={() => copyToClipboard(bscAddress, "bsc")}
                      className="p-2 hover:bg-gray-800 rounded transition"
                    >
                      {copiedField === "bsc" ? (
                        <Check className="h-4 w-4 text-green-400" />
                      ) : (
                        <Copy className="h-4 w-4 text-gray-400" />
                      )}
                    </button>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-purple-500/20 bg-purple-500/5">
                <CardHeader>
                  <CardTitle className="text-sm flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-purple-400" />
                    Ethereum Address
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 text-xs bg-gray-900 p-2 rounded font-mono break-all">
                      {ethAddress}
                    </code>
                    <button
                      onClick={() => copyToClipboard(ethAddress, "eth")}
                      className="p-2 hover:bg-gray-800 rounded transition"
                    >
                      {copiedField === "eth" ? (
                        <Check className="h-4 w-4 text-green-400" />
                      ) : (
                        <Copy className="h-4 w-4 text-gray-400" />
                      )}
                    </button>
                  </div>
                </CardContent>
              </Card>

              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setStep("eth")} className="flex-1">
                  Back
                </Button>
                <Button onClick={handleConfirm} className="flex-1 bg-gradient-to-r from-green-500 to-cyan-500 hover:from-green-600 hover:to-cyan-600">
                  Create Wallet
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
