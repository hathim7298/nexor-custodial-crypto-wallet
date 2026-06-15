import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { BookMarked, Plus, Trash2, Loader2, Copy } from "lucide-react";
import { toast } from "sonner";
import { CHAIN_REGISTRY, getChainById } from "@/lib/chainRegistry";

export default function AddressBookManager() {
  const [label, setLabel] = useState("");
  const [chainId, setChainId] = useState("");
  const [address, setAddress] = useState("");

  const utils = trpc.useUtils();
  const listQuery = trpc.addressBook.list.useQuery();
  const addMutation = trpc.addressBook.add.useMutation();
  const deleteMutation = trpc.addressBook.delete.useMutation();

  const entries = listQuery.data || [];

  function handleAdd() {
    const l = label.trim();
    const a = address.trim();
    if (!l || !chainId || a.length < 10) {
      toast.error("Enter a label, chain, and a valid address");
      return;
    }
    addMutation.mutate(
      { label: l, chainId: chainId as any, address: a },
      {
        onSuccess: () => {
          utils.addressBook.list.invalidate();
          setLabel("");
          setAddress("");
          toast.success("Recipient saved");
        },
        onError: (e) => toast.error(e.message),
      }
    );
  }

  function handleDelete(id: number) {
    deleteMutation.mutate(
      { id },
      { onSuccess: () => utils.addressBook.list.invalidate() }
    );
  }

  function copyAddress(addr: string) {
    navigator.clipboard.writeText(addr);
    toast.success("Address copied");
  }

  return (
    <Card className="bg-card/60 backdrop-blur border-border/30">
      <CardHeader>
        <CardTitle className="text-lg text-foreground flex items-center gap-2">
          <BookMarked className="w-5 h-5 text-neon-cyan" />
          Address Book
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Add form */}
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">Label</Label>
            <Input
              placeholder="e.g. Cold storage"
              value={label}
              maxLength={64}
              onChange={(e) => setLabel(e.target.value)}
              className="w-44 h-9 bg-secondary/30 border-border/50 text-sm"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">Chain</Label>
            <Select value={chainId} onValueChange={setChainId}>
              <SelectTrigger className="w-40 h-9 bg-secondary/30 border-border/50 text-sm">
                <SelectValue placeholder="Select chain…" />
              </SelectTrigger>
              <SelectContent className="bg-card border-border/50 max-h-72">
                {CHAIN_REGISTRY.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} ({c.symbol})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1 flex-1 min-w-56">
            <Label className="text-[11px] text-muted-foreground">Address</Label>
            <Input
              placeholder="Recipient address"
              value={address}
              maxLength={128}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full h-9 bg-secondary/30 border-border/50 font-mono text-sm"
            />
          </div>
          <Button
            size="sm"
            onClick={handleAdd}
            disabled={addMutation.isPending}
            className="h-9 bg-gradient-to-r from-neon-cyan to-neon-purple text-white"
          >
            {addMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <Plus className="w-4 h-4 mr-1" /> Save
              </>
            )}
          </Button>
        </div>

        {/* List */}
        {listQuery.isLoading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="w-5 h-5 animate-spin text-neon-cyan" />
          </div>
        ) : entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No saved recipients yet. Add one above, or save an address while
            sending.
          </p>
        ) : (
          <div className="space-y-2">
            {entries.map((e) => {
              const chain = getChainById(e.chainId);
              return (
                <div
                  key={e.id}
                  className="flex items-center justify-between rounded-lg border border-border/30 bg-secondary/20 p-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-foreground truncate">
                        {e.label}
                      </p>
                      <span
                        className="text-[10px] px-2 py-0.5 rounded-full border"
                        style={{
                          borderColor: chain?.color
                            ? `${chain.color}55`
                            : undefined,
                          color: chain?.color || undefined,
                        }}
                      >
                        {chain?.name || e.chainId}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground font-mono truncate">
                      {e.address}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => copyAddress(e.address)}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <Copy className="w-4 h-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDelete(e.id)}
                      className="text-muted-foreground hover:text-red-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
