import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Loader2, ShieldCheck, Clock, XCircle, UserCheck } from "lucide-react";
import { toast } from "sonner";

const COUNTRIES = [
  "United States", "United Kingdom", "Canada", "Australia", "Germany", "France",
  "Japan", "South Korea", "Singapore", "India", "Brazil", "Mexico", "Nigeria",
  "South Africa", "United Arab Emirates", "Switzerland", "Netherlands", "Sweden",
  "Norway", "Denmark", "Italy", "Spain", "Portugal", "Ireland", "New Zealand",
];

export default function KycOnboarding() {
  const kycQuery = trpc.kyc.getStatus.useQuery();
  const submitMutation = trpc.kyc.submit.useMutation({
    onSuccess: () => {
      toast.success("KYC submitted successfully! Pending admin review.");
      kycQuery.refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const [form, setForm] = useState({
    fullName: "",
    dateOfBirth: "",
    country: "",
    address: "",
    phone: "",
    idType: "" as "passport" | "drivers_license" | "national_id" | "",
    idNumber: "",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.idType) {
      toast.error("Please select an ID type");
      return;
    }
    submitMutation.mutate({
      fullName: form.fullName,
      dateOfBirth: form.dateOfBirth,
      country: form.country,
      address: form.address || undefined,
      phone: form.phone || undefined,
      idType: form.idType,
      idNumber: form.idNumber,
    });
  };

  if (kycQuery.isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-neon-cyan" />
      </div>
    );
  }

  const { kycStatus, submission } = kycQuery.data || { kycStatus: "none", submission: null };

  // Pending state
  if (kycStatus === "pending") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="bg-card/80 backdrop-blur border-border/30 max-w-md w-full">
          <CardContent className="p-8 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-yellow-500/10 border border-yellow-500/30 flex items-center justify-center mx-auto">
              <Clock className="w-8 h-8 text-yellow-500" />
            </div>
            <h2 className="text-xl font-bold text-foreground">KYC Under Review</h2>
            <p className="text-muted-foreground text-sm">
              Your identity verification is being reviewed by our team. This usually takes 24-48 hours.
            </p>
            <Badge variant="secondary" className="bg-yellow-500/10 text-yellow-500 border-yellow-500/30">
              Pending Review
            </Badge>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Rejected state - show rejection notice above the form so user can resubmit
  const rejectedNotice = kycStatus === "rejected" ? (
    <div className="bg-red-500/5 border border-red-500/20 rounded-lg p-4 mb-4">
      <div className="flex items-center gap-2 mb-1">
        <XCircle className="w-4 h-4 text-red-400" />
        <p className="text-sm font-medium text-red-400">Previous submission rejected</p>
      </div>
      {submission?.rejectionReason && (
        <p className="text-xs text-red-400/80 ml-6">Reason: {submission.rejectionReason}</p>
      )}
      <p className="text-xs text-muted-foreground ml-6 mt-1">Please correct the information and resubmit below.</p>
    </div>
  ) : null;

  // Form state (none or rejected resubmit)
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      {/* Background effects */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-neon-cyan/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-neon-purple/5 rounded-full blur-3xl" />
      </div>

      <Card className="relative z-10 bg-card/80 backdrop-blur border-border/30 max-w-lg w-full">
        <CardHeader className="text-center pb-4">
          <div className="w-14 h-14 rounded-full bg-neon-cyan/10 border border-neon-cyan/30 flex items-center justify-center mx-auto mb-3">
            <UserCheck className="w-7 h-7 text-neon-cyan" />
          </div>
          <CardTitle className="text-xl font-bold text-foreground">Identity Verification</CardTitle>
          <p className="text-sm text-muted-foreground mt-1">
            Complete KYC to access your wallet and trading features.
          </p>
        </CardHeader>
        <CardContent>
          {rejectedNotice}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-foreground text-xs">Full Legal Name *</Label>
                <Input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="John Doe"
                  className="bg-input/50 border-border/50 text-foreground"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-foreground text-xs">Date of Birth *</Label>
                <Input
                  required
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                  className="bg-input/50 border-border/50 text-foreground"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-foreground text-xs">Country *</Label>
                <Select
                  value={form.country}
                  onValueChange={(val) => setForm({ ...form, country: val })}
                >
                  <SelectTrigger className="bg-input/50 border-border/50 text-foreground">
                    <SelectValue placeholder="Select country" />
                  </SelectTrigger>
                  <SelectContent>
                    {COUNTRIES.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-foreground text-xs">Phone Number</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+1 234 567 8900"
                  className="bg-input/50 border-border/50 text-foreground"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-foreground text-xs">Residential Address</Label>
              <Input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="123 Main St, City, State"
                className="bg-input/50 border-border/50 text-foreground"
              />
            </div>

            <div className="border-t border-border/30 pt-4">
              <p className="text-xs text-muted-foreground mb-3 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Government-issued ID verification
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-foreground text-xs">ID Type *</Label>
                  <Select
                    value={form.idType}
                    onValueChange={(val) => setForm({ ...form, idType: val as any })}
                  >
                    <SelectTrigger className="bg-input/50 border-border/50 text-foreground">
                      <SelectValue placeholder="Select ID type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="passport">Passport</SelectItem>
                      <SelectItem value="drivers_license">Driver's License</SelectItem>
                      <SelectItem value="national_id">National ID</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="text-foreground text-xs">ID Number *</Label>
                  <Input
                    required
                    value={form.idNumber}
                    onChange={(e) => setForm({ ...form, idNumber: e.target.value })}
                    placeholder="AB1234567"
                    className="bg-input/50 border-border/50 text-foreground"
                  />
                </div>
              </div>
            </div>

            <Button
              type="submit"
              disabled={submitMutation.isPending || !form.fullName || !form.dateOfBirth || !form.country || !form.idType || !form.idNumber}
              className="w-full bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold hover:opacity-90 mt-4"
            >
              {submitMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <ShieldCheck className="w-4 h-4 mr-2" />
              )}
              Submit Verification
            </Button>

            <p className="text-[10px] text-muted-foreground text-center mt-2">
              Your information is encrypted and stored securely. We comply with global KYC/AML regulations.
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
