import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, CheckCircle, XCircle, ArrowLeft, ShieldCheck, Eye } from "lucide-react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import AdminNav from "@/components/AdminNav";

export default function AdminKyc() {
  const { user, isAuthenticated, loading } = useAuth();
  const [, navigate] = useLocation();
  const kycQuery = trpc.admin.listKyc.useQuery(undefined, {
    enabled: isAuthenticated && user?.role === "admin",
  });
  const approveMutation = trpc.admin.approveKyc.useMutation({
    onSuccess: () => { toast.success("KYC approved"); kycQuery.refetch(); },
    onError: (e) => toast.error(e.message),
  });
  const rejectMutation = trpc.admin.rejectKyc.useMutation({
    onSuccess: () => { toast.success("KYC rejected"); kycQuery.refetch(); setRejectDialog(null); },
    onError: (e) => toast.error(e.message),
  });

  const [rejectDialog, setRejectDialog] = useState<{ id: number; name: string } | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [viewDialog, setViewDialog] = useState<any | null>(null);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-neon-cyan" />
      </div>
    );
  }

  if (!isAuthenticated || user?.role !== "admin") {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center px-4">
        <Card className="w-full max-w-md bg-card/80 backdrop-blur-xl border-border/50">
          <CardContent className="pt-6 text-center">
            <ShieldCheck className="w-12 h-12 text-destructive mx-auto mb-4" />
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

  const submissions = kycQuery.data || [];

  return (
    <div className="min-h-screen bg-[#0a0a0f] p-6">
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/3 w-96 h-96 bg-neon-cyan/3 rounded-full blur-[120px]" />
        <div className="absolute bottom-0 right-1/3 w-96 h-96 bg-neon-purple/3 rounded-full blur-[120px]" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto space-y-6">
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
            <h1 className="text-2xl font-bold gradient-text">KYC Review</h1>
          </div>
          <Badge variant="secondary">
            {submissions.filter(s => s.status === "pending").length} Pending
          </Badge>
        </div>

        <AdminNav />

        <Card className="bg-card/80 backdrop-blur-xl border-border/50">
          <CardHeader>
            <CardTitle className="text-foreground text-sm">All KYC Submissions</CardTitle>
          </CardHeader>
          <CardContent>
            {kycQuery.isLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-neon-cyan" />
              </div>
            ) : submissions.length === 0 ? (
              <p className="text-center text-muted-foreground py-8 text-sm">No KYC submissions yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Full Name</TableHead>
                      <TableHead>Country</TableHead>
                      <TableHead>ID Type</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Submitted</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {submissions.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell className="text-xs">
                          <div>
                            <p className="font-medium text-foreground">{s.userName || "—"}</p>
                            <p className="text-muted-foreground">{s.userEmail || "—"}</p>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-foreground">{s.fullName}</TableCell>
                        <TableCell className="text-xs text-foreground">{s.country}</TableCell>
                        <TableCell className="text-xs text-foreground capitalize">
                          {s.idType.replace("_", " ")}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="secondary"
                            className={
                              s.status === "approved"
                                ? "bg-green-500/10 text-green-400 border-green-500/30"
                                : s.status === "rejected"
                                ? "bg-red-500/10 text-red-400 border-red-500/30"
                                : "bg-yellow-500/10 text-yellow-400 border-yellow-500/30"
                            }
                          >
                            {s.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(s.submittedAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setViewDialog(s)}
                              className="text-neon-cyan hover:text-neon-cyan/80 h-7 px-2"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </Button>
                            {s.status === "pending" && (
                              <>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => approveMutation.mutate({ submissionId: s.id })}
                                  disabled={approveMutation.isPending}
                                  className="text-green-400 hover:text-green-300 h-7 px-2"
                                >
                                  <CheckCircle className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setRejectDialog({ id: s.id, name: s.fullName })}
                                  className="text-red-400 hover:text-red-300 h-7 px-2"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                </Button>
                              </>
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

      {/* View Details Dialog */}
      <Dialog open={!!viewDialog} onOpenChange={() => setViewDialog(null)}>
        <DialogContent className="bg-card border-border/30 max-w-md">
          <DialogHeader>
            <DialogTitle className="text-foreground">KYC Details</DialogTitle>
          </DialogHeader>
          {viewDialog && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-2">
                <div><p className="text-muted-foreground text-xs">Full Name</p><p className="text-foreground">{viewDialog.fullName}</p></div>
                <div><p className="text-muted-foreground text-xs">Date of Birth</p><p className="text-foreground">{viewDialog.dateOfBirth}</p></div>
                <div><p className="text-muted-foreground text-xs">Country</p><p className="text-foreground">{viewDialog.country}</p></div>
                <div><p className="text-muted-foreground text-xs">Phone</p><p className="text-foreground">{viewDialog.phone || "—"}</p></div>
                <div className="col-span-2"><p className="text-muted-foreground text-xs">Address</p><p className="text-foreground">{viewDialog.address || "—"}</p></div>
                <div><p className="text-muted-foreground text-xs">ID Type</p><p className="text-foreground capitalize">{viewDialog.idType?.replace("_", " ")}</p></div>
                <div><p className="text-muted-foreground text-xs">ID Number</p><p className="text-foreground font-mono">{viewDialog.idNumber}</p></div>
              </div>
              {viewDialog.rejectionReason && (
                <div className="bg-red-500/5 border border-red-500/20 rounded p-2">
                  <p className="text-xs text-red-400">Rejection: {viewDialog.rejectionReason}</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={!!rejectDialog} onOpenChange={() => setRejectDialog(null)}>
        <DialogContent className="bg-card border-border/30 max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-foreground">Reject KYC</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Rejecting KYC for <span className="text-foreground font-medium">{rejectDialog?.name}</span>
            </p>
            <Input
              placeholder="Reason for rejection..."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="bg-input/50 border-border/50 text-foreground"
            />
            <Button
              onClick={() => {
                if (rejectDialog && rejectReason) {
                  rejectMutation.mutate({ submissionId: rejectDialog.id, reason: rejectReason });
                }
              }}
              disabled={!rejectReason || rejectMutation.isPending}
              className="w-full bg-red-600 hover:bg-red-700 text-white"
            >
              {rejectMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Confirm Rejection"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
