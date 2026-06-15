import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Eye, EyeOff, Copy, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

interface SeedBackupModalProps {
  mnemonic: string;
  onClose: () => void;
}

export default function SeedBackupModal({ mnemonic, onClose }: SeedBackupModalProps) {
  const [revealed, setRevealed] = useState(false);
  const words = mnemonic.split(" ");

  useEffect(() => {
    function handleVisibilityChange() {
      if (document.hidden) {
        setRevealed(false);
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  function copyMnemonic() {
    navigator.clipboard.writeText(mnemonic);
    toast.success("Seed phrase copied! Clear clipboard after use.");
  }

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="bg-card border-border/50 max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-foreground">Seed Phrase Backup</DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Store this phrase in a secure location. Anyone with access can control your funds.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-destructive mt-0.5 shrink-0" />
            <p className="text-xs text-destructive/80">
              Never share your seed phrase with anyone. Never enter it on any website.
              Nexor Wallet will never ask for your seed phrase.
            </p>
          </div>

          {!revealed ? (
            <div className="relative">
              <div className="bg-secondary/30 rounded-lg p-6 filter blur-md select-none">
                <div className="grid grid-cols-3 gap-2">
                  {words.map((_, i) => (
                    <div key={i} className="h-6 bg-secondary/50 rounded" />
                  ))}
                </div>
              </div>
              <div className="absolute inset-0 flex items-center justify-center">
                <Button
                  onClick={() => setRevealed(true)}
                  variant="outline"
                  className="border-border/50 bg-card/80 backdrop-blur"
                >
                  <Eye className="w-4 h-4 mr-2" /> Reveal Seed Phrase
                </Button>
              </div>
            </div>
          ) : (
            <div className="bg-secondary/30 rounded-lg p-4 border border-border/30">
              <div className="grid grid-cols-3 gap-2">
                {words.map((word, i) => (
                  <div key={i} className="flex items-center gap-1.5 py-1">
                    <span className="text-xs text-muted-foreground w-5 text-right">{i + 1}.</span>
                    <span className="text-sm font-mono text-foreground">{word}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-2">
            {revealed && (
              <>
                <Button
                  onClick={copyMnemonic}
                  variant="outline"
                  className="flex-1 border-border/50"
                >
                  <Copy className="w-4 h-4 mr-2" /> Copy
                </Button>
                <Button
                  onClick={() => setRevealed(false)}
                  variant="outline"
                  className="flex-1 border-border/50"
                >
                  <EyeOff className="w-4 h-4 mr-2" /> Hide
                </Button>
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
