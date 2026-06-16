import { useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import QRCode from "qrcode";

interface QRCodeModalProps {
  address: string;
  chain: string;
  isAssigned?: boolean;
  onClose: () => void;
}

export default function QRCodeModal({ address, chain, isAssigned, onClose }: QRCodeModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (canvasRef.current) {
      QRCode.toCanvas(canvasRef.current, address, {
        width: 200,
        margin: 2,
        color: {
          dark: "#ffffff",
          light: "#0a0a0f",
        },
      });
    }
  }, [address]);

  function copyAddress() {
    navigator.clipboard.writeText(address);
    toast.success("Address copied!");
  }

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="bg-card border-border/50 max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-foreground text-center">
            Receive {chain}
          </DialogTitle>
        </DialogHeader>
        <div className="flex flex-col items-center space-y-4 py-4">
          <div className="bg-[#0a0a0f] p-4 rounded-xl border border-border/30">
            <canvas ref={canvasRef} />
          </div>
          {isAssigned && (
            <div className="w-full bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
              <p className="text-xs text-amber-200/90 text-center">
                This address was assigned by Nexor and is not derived from your
                seed phrase. Funds received here may not be spendable from this
                wallet. Confirm it before sharing.
              </p>
            </div>
          )}
          <div className="w-full bg-secondary/30 rounded-lg p-3">
            <p className="text-xs font-mono text-muted-foreground break-all text-center">
              {address}
            </p>
          </div>
          <Button
            onClick={copyAddress}
            variant="outline"
            className="w-full border-border/50 text-foreground"
          >
            <Copy className="w-4 h-4 mr-2" /> Copy Address
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
