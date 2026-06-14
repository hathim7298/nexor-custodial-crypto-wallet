import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Shield, Loader2, ArrowLeft, Users, ShieldCheck, Wallet, Link as LinkIcon, Bell } from "lucide-react";
import { useLocation, Link } from "wouter";
import AdminNav from "@/components/AdminNav";

export default function AdminDashboard() {
  const { user, isAuthenticated, loading } = useAuth();
  const [, navigate] = useLocation();

  const queryOpts = {
    enabled: isAuthenticated && user?.role === "admin",
  };

  const usersQuery = trpc.admin.listUsers.useQuery(undefined, queryOpts);
  const invitesQuery = trpc.admin.listInvites.useQuery(undefined, queryOpts);
  const kycQuery = trpc.admin.listKyc.useQuery(undefined, queryOpts);
  const balancesQuery = trpc.admin.allBalances.useQuery(undefined, queryOpts);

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

  const isLoadingData = usersQuery.isLoading || invitesQuery.isLoading || kycQuery.isLoading || balancesQuery.isLoading;

  const totalUsers = usersQuery.data?.length || 0;
  const activeInvites = invitesQuery.data?.filter(i => i.active && i.usesLeft > 0).length || 0;
  const pendingKyc = kycQuery.data?.filter(k => k.status === "pending").length || 0;
  
  // Count unique users with balance or total entries
  const totalBalances = balancesQuery.data?.length || 0;

  return (
    <div className="min-h-screen bg-[#0a0a0f] p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/dashboard")}
            className="text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4 mr-1" /> Back to App
          </Button>
          <h1 className="text-2xl font-bold gradient-text">Admin Hub</h1>
        </div>

        <AdminNav />

        {isLoadingData ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-neon-cyan" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="bg-card/80 backdrop-blur-xl border-border/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Users className="w-4 h-4 text-neon-cyan" />
                  Total Users
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-foreground">{totalUsers}</div>
              </CardContent>
            </Card>

            <Card className="bg-card/80 backdrop-blur-xl border-border/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <LinkIcon className="w-4 h-4 text-neon-purple" />
                  Active Invites
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-foreground">{activeInvites}</div>
              </CardContent>
            </Card>

            <Card className="bg-card/80 backdrop-blur-xl border-border/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-yellow-400" />
                  Pending KYC
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-foreground">{pendingKyc}</div>
              </CardContent>
            </Card>

            <Card className="bg-card/80 backdrop-blur-xl border-border/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-neon-green" />
                  Total Balances
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-foreground">{totalBalances}</div>
              </CardContent>
            </Card>
          </div>
        )}
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
          <Link href="/admin/invites">
            <div className="block cursor-pointer">
              <Card className="bg-card/60 backdrop-blur-xl border-border/30 hover:border-neon-purple/50 transition-colors h-full">
                <CardContent className="p-6 flex items-start gap-4">
                  <div className="p-3 bg-neon-purple/10 rounded-lg">
                    <Users className="w-6 h-6 text-neon-purple" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-foreground">Invite Management</h3>
                    <p className="text-sm text-muted-foreground mt-1">Generate and manage invite codes for new users.</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </Link>
          
          <Link href="/admin/balances">
            <div className="block cursor-pointer">
              <Card className="bg-card/60 backdrop-blur-xl border-border/30 hover:border-neon-cyan/50 transition-colors h-full">
                <CardContent className="p-6 flex items-start gap-4">
                  <div className="p-3 bg-neon-cyan/10 rounded-lg">
                    <Wallet className="w-6 h-6 text-neon-cyan" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-foreground">Balance Management</h3>
                    <p className="text-sm text-muted-foreground mt-1">Credit or debit user balances across different chains.</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </Link>

          <Link href="/admin/kyc">
            <div className="block cursor-pointer">
              <Card className="bg-card/60 backdrop-blur-xl border-border/30 hover:border-neon-green/50 transition-colors h-full">
                <CardContent className="p-6 flex items-start gap-4">
                  <div className="p-3 bg-neon-green/10 rounded-lg">
                    <ShieldCheck className="w-6 h-6 text-neon-green" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-foreground">KYC Review</h3>
                    <p className="text-sm text-muted-foreground mt-1">Review, approve, or reject user identity verification submissions.</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </Link>

          <Link href="/admin/notifications">
            <div className="block cursor-pointer">
              <Card className="bg-card/60 backdrop-blur-xl border-border/30 hover:border-blue-500/50 transition-colors h-full">
                <CardContent className="p-6 flex items-start gap-4">
                  <div className="p-3 bg-blue-500/10 rounded-lg">
                    <Bell className="w-6 h-6 text-blue-400" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-foreground">Notifications</h3>
                    <p className="text-sm text-muted-foreground mt-1">Broadcast system alerts or send targeted messages to users.</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}
