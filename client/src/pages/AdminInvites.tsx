import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Copy, Ban, ArrowLeft, Shield, Loader2 } from "lucide-react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import AdminNav from "@/components/AdminNav";

export default function AdminInvites() {
  const { user, isAuthenticated, loading } = useAuth();
  const [, navigate] = useLocation();

  const [uses, setUses] = useState(1);
  const [expiresInHours, setExpiresInHours] = useState(72);
  const [label, setLabel] = useState("");

  const invitesQuery = trpc.admin.listInvites.useQuery(undefined, {
    enabled: isAuthenticated && user?.role === "admin",
  });

  const createMutation = trpc.admin.createInvite.useMutation({
    onSuccess: (data) => {
      toast.success(`Invite code created: ${data.code}`);
      invitesQuery.refetch();
      setLabel("");
    },
    onError: (err) => toast.error(err.message),
  });

  const deactivateMutation = trpc.admin.deactivateInvite.useMutation({
    onSuccess: () => {
      toast.success("Invite code deactivated");
      invitesQuery.refetch();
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
            <Button onClick={() => navigate("/")} variant="outline">
              Go Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  function copyInviteLink(code: string) {
    const url = `${window.location.origin}/invite?code=${code}`;
    navigator.clipboard.writeText(url);
    toast.success("Invite link copied!");
  }

  return (
    <div className="min-h-screen bg-[#0a0a0f] p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/dashboard")}
              className="text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="w-4 h-4 mr-1" /> Back to App
            </Button>
            <h1 className="text-2xl font-bold gradient-text">Invite Management</h1>
          </div>
        </div>

        <AdminNav />

        {/* Create invite form */}
        <Card className="bg-card/80 backdrop-blur-xl border-border/50">
          <CardHeader>
            <CardTitle className="text-lg text-foreground flex items-center gap-2">
              <Plus className="w-5 h-5 text-neon-cyan" />
              Generate New Invite Code
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label className="text-muted-foreground">Uses</Label>
                <Input
                  type="number"
                  min={1}
                  value={uses}
                  onChange={(e) => setUses(Number(e.target.value))}
                  className="bg-input/50 border-border/50"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-muted-foreground">Expires In (hours)</Label>
                <Input
                  type="number"
                  min={1}
                  value={expiresInHours}
                  onChange={(e) => setExpiresInHours(Number(e.target.value))}
                  className="bg-input/50 border-border/50"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-muted-foreground">Label (optional)</Label>
                <Input
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. Beta testers"
                  className="bg-input/50 border-border/50"
                />
              </div>
              <div className="flex items-end">
                <Button
                  onClick={() => createMutation.mutate({ uses, expiresInHours, label: label || undefined })}
                  disabled={createMutation.isPending}
                  className="w-full bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold hover:opacity-90"
                >
                  {createMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Plus className="w-4 h-4 mr-1" /> Generate
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Invite codes list */}
        <Card className="bg-card/80 backdrop-blur-xl border-border/50">
          <CardHeader>
            <CardTitle className="text-lg text-foreground">All Invite Codes</CardTitle>
          </CardHeader>
          <CardContent>
            {invitesQuery.isLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-neon-cyan" />
              </div>
            ) : !invitesQuery.data?.length ? (
              <p className="text-center text-muted-foreground py-8">No invite codes yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border/30">
                      <TableHead className="text-muted-foreground">Code</TableHead>
                      <TableHead className="text-muted-foreground">Label</TableHead>
                      <TableHead className="text-muted-foreground">Uses Left</TableHead>
                      <TableHead className="text-muted-foreground">Expires</TableHead>
                      <TableHead className="text-muted-foreground">Status</TableHead>
                      <TableHead className="text-muted-foreground">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invitesQuery.data.map((invite) => (
                      <TableRow key={invite.id} className="border-border/20">
                        <TableCell className="font-mono text-sm text-foreground">
                          {invite.code}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {invite.label || "—"}
                        </TableCell>
                        <TableCell className="text-foreground">{invite.usesLeft}</TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {invite.expiresAt
                            ? new Date(invite.expiresAt).toLocaleDateString()
                            : "Never"}
                        </TableCell>
                        <TableCell>
                          {!invite.active ? (
                            <Badge variant="destructive">Revoked</Badge>
                          ) : invite.usesLeft <= 0 ? (
                            <Badge variant="secondary">Exhausted</Badge>
                          ) : invite.expiresAt && new Date(invite.expiresAt) < new Date() ? (
                            <Badge variant="secondary">Expired</Badge>
                          ) : (
                            <Badge className="bg-neon-green/20 text-neon-green border-neon-green/30">
                              Active
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => copyInviteLink(invite.code)}
                              className="text-neon-cyan hover:text-neon-cyan/80"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </Button>
                            {invite.active && invite.usesLeft > 0 && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => deactivateMutation.mutate({ code: invite.code })}
                                className="text-destructive hover:text-destructive/80"
                              >
                                <Ban className="w-3.5 h-3.5" />
                              </Button>
                            )}
                          </div>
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
    </div>
  );
}
