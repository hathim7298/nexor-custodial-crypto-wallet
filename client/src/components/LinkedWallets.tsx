import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Copy, QrCode, Link2 } from "lucide-react";
import { getChainById } from "@/lib/chainRegistry";

export interface LinkedWalletRow {
  id: number;
  chainId: string;
  tokenSymbol: string | null;
  address: string;
  label: string;
  description: string | null;
}

interface LinkedWalletsProps {
  wallets: LinkedWalletRow[];
  onCopy: (address: string) => void;
  onReceive: (info: {
    address: string;
    chain: string;
    isAssigned: boolean;
  }) => void;
}

// Admin-assigned, additive receive-only wallet cards shown ALONGSIDE the user's
// seed-derived addresses. These are platform-assigned (not derived from the
// user's seed phrase), so each card carries an explicit disclosure and never
// offers a Send action — sending stays on seed-derived addresses only.
export default function LinkedWallets({
  wallets,
  onCopy,
  onReceive,
}: LinkedWalletsProps) {
  if (!wallets.length) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Link2 className="w-4 h-4 text-neon-cyan" />
        <h3 className="text-sm font-semibold text-foreground">Linked Wallets</h3>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {wallets.map((w) => {
          const chain = getChainById(w.chainId);
          const chainName = chain?.name ?? w.chainId;
          const color = chain?.color ?? "#22d3ee";
          return (
            <Card
              key={w.id}
              className="bg-card/60 backdrop-blur border-neon-cyan/20 hover:border-neon-cyan/40 transition-all duration-200"
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
                      style={{ backgroundColor: color + "20", color }}
                    >
                      {chain?.icon ?? "◎"}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">
                        {w.label}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {w.tokenSymbol ? `${w.tokenSymbol} · ` : ""}
                        {chainName}
                      </p>
                    </div>
                  </div>
                  <Badge className="bg-neon-cyan/15 text-neon-cyan border-neon-cyan/30 text-[10px] shrink-0">
                    Linked
                  </Badge>
                </div>

                {w.description && (
                  <p className="text-xs text-muted-foreground/90 mb-3 leading-relaxed">
                    {w.description}
                  </p>
                )}

                <div className="bg-secondary/30 rounded-lg p-2 mb-3">
                  <p className="text-xs font-mono text-muted-foreground break-all">
                    {w.address}
                  </p>
                  <p className="text-[10px] text-amber-300/80 mt-1">
                    Platform-assigned · not from your seed. Always confirm the
                    address before sending funds.
                  </p>
                </div>

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onCopy(w.address)}
                    className="text-neon-cyan hover:text-neon-cyan/80 flex-1 text-xs"
                  >
                    <Copy className="w-3.5 h-3.5 mr-1" /> Copy
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      onReceive({
                        address: w.address,
                        chain: chainName,
                        isAssigned: true,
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
    </div>
  );
}
