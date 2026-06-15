import { useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Send, Loader2, AlertTriangle, BookmarkPlus } from "lucide-react";
import { getChainById } from "@/lib/chainRegistry";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

interface SendModalProps {
  chainId: string;
  onClose: () => void;
}

function shortenAddress(addr: string): string {
  if (addr.length <= 14) return addr;
  return `${addr.slice(0, 8)}…${addr.slice(-6)}`;
}

export default function SendModal({ chainId, onClose }: SendModalProps) {
  const chain = getChainById(chainId);
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [txHex, setTxHex] = useState("");
  const [isSigning, setIsSigning] = useState(false);
  const [signed, setSigned] = useState(false);
  const [saveLabel, setSaveLabel] = useState("");

  const utils = trpc.useUtils();
  const addressBookQuery = trpc.addressBook.list.useQuery();
  const saveMutation = trpc.addressBook.add.useMutation();

  const savedForChain = useMemo(
    () => (addressBookQuery.data || []).filter((e) => e.chainId === chainId),
    [addressBookQuery.data, chainId]
  );

  const alreadySaved = useMemo(
    () =>
      savedForChain.some(
        (e) => e.address.toLowerCase() === recipient.trim().toLowerCase()
      ),
    [savedForChain, recipient]
  );

  function handleSaveRecipient() {
    const label = saveLabel.trim();
    const address = recipient.trim();
    if (!label || !address) {
      toast.error("Enter an address and a label to save");
      return;
    }
    saveMutation.mutate(
      { label, chainId: chainId as any, address },
      {
        onSuccess: () => {
          toast.success("Recipient saved to address book");
          setSaveLabel("");
          utils.addressBook.list.invalidate();
        },
        onError: (e) => toast.error(e.message),
      }
    );
  }

  async function handleSign() {
    if (!recipient || !amount) {
      toast.error("Please fill in all fields");
      return;
    }

    setIsSigning(true);
    // Simulate transaction signing (in production, this would use the actual chain SDK)
    await new Promise((resolve) => setTimeout(resolve, 1500));

    // Generate a mock signed transaction hex
    const mockTxHex = "0x" + Array.from({ length: 64 }, () =>
      Math.floor(Math.random() * 16).toString(16)
    ).join("");

    setTxHex(mockTxHex);
    setSigned(true);
    setIsSigning(false);
    toast.success("Transaction signed locally");
  }

  async function handleBroadcast() {
    if (!txHex) return;
    // In production, this would broadcast to the chain's RPC
    toast.info("Broadcasting transaction...");
    await new Promise((resolve) => setTimeout(resolve, 1000));
    toast.success(`Transaction broadcast to ${chain?.name || "network"}`);
    onClose();
  }

  function copyTxHex() {
    navigator.clipboard.writeText(txHex);
    toast.success("Transaction hex copied!");
  }

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="bg-card border-border/50 max-w-md">
        <DialogHeader>
          <DialogTitle className="text-foreground">
            Send {chain?.symbol || ""}
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Sign a transaction locally. Your private key never leaves the browser.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          {!signed ? (
            <>
              {savedForChain.length > 0 && (
                <div className="space-y-2">
                  <Label className="text-muted-foreground">Saved Recipients</Label>
                  <Select value="" onValueChange={(addr) => setRecipient(addr)}>
                    <SelectTrigger className="bg-input/50 border-border/50 text-sm">
                      <SelectValue placeholder="Choose a saved recipient…" />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border/50">
                      {savedForChain.map((e) => (
                        <SelectItem key={e.id} value={e.address}>
                          {e.label} — {shortenAddress(e.address)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-2">
                <Label className="text-muted-foreground">Recipient Address</Label>
                <Input
                  placeholder={`Enter ${chain?.symbol || ""} address...`}
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  className="bg-input/50 border-border/50 font-mono text-sm"
                />
              </div>

              {recipient.trim().length >= 10 && !alreadySaved && (
                <div className="flex items-end gap-2">
                  <div className="flex-1 space-y-1">
                    <Label className="text-[11px] text-muted-foreground">
                      Save this address
                    </Label>
                    <Input
                      placeholder="Label (e.g. Hardware wallet)"
                      value={saveLabel}
                      onChange={(e) => setSaveLabel(e.target.value)}
                      maxLength={64}
                      className="bg-input/50 border-border/50 text-sm"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleSaveRecipient}
                    disabled={!saveLabel.trim() || saveMutation.isPending}
                    className="border-border/50"
                  >
                    {saveMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <BookmarkPlus className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              )}

              <div className="space-y-2">
                <Label className="text-muted-foreground">Amount ({chain?.symbol})</Label>
                <Input
                  type="number"
                  placeholder="0.0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="bg-input/50 border-border/50"
                />
              </div>
              <div className="bg-secondary/30 rounded-lg p-3 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-neon-cyan mt-0.5 shrink-0" />
                <p className="text-xs text-muted-foreground">
                  Transaction will be signed client-side using your local private key.
                  No keys are transmitted to any server.
                </p>
              </div>
              <Button
                onClick={handleSign}
                disabled={isSigning || !recipient || !amount}
                className="w-full bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold"
              >
                {isSigning ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <Send className="w-4 h-4 mr-2" /> Sign Transaction
                  </>
                )}
              </Button>
            </>
          ) : (
            <>
              <div className="space-y-2">
                <Label className="text-muted-foreground">Signed Transaction Hex</Label>
                <div className="bg-secondary/30 rounded-lg p-3 border border-border/30">
                  <p className="text-xs font-mono text-muted-foreground break-all">
                    {txHex}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={copyTxHex}
                  variant="outline"
                  className="flex-1 border-border/50"
                >
                  Copy Hex
                </Button>
                <Button
                  onClick={handleBroadcast}
                  className="flex-1 bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold"
                >
                  Broadcast
                </Button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
