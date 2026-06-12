import { useState, useEffect } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Lock, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { useLocation, useSearch } from "wouter";

import { toast } from "sonner";

export default function InvitePage() {
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const codeFromUrl = params.get("code") || "";

  const [code, setCode] = useState(codeFromUrl);
  const [validated, setValidated] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");

  const checkMutation = trpc.invite.check.useMutation();

  // Auto-validate if code comes from URL
  useEffect(() => {
    if (codeFromUrl && !validated) {
      handleCheck(codeFromUrl);
    }
  }, [codeFromUrl]);

  const handleCheck = async (codeToCheck?: string) => {
    const checkCode = (codeToCheck ?? code).trim();
    if (!checkCode) {
      setError("Please enter an invite code");
      return;
    }
    setChecking(true);
    setError("");
    try {
      const result = await checkMutation.mutateAsync({ code: checkCode });
      if (result.valid) {
        setValidated(true);
        toast.success("Invite code accepted!");
      } else {
        setError(result.reason || "Invalid code");
      }
    } catch (e: any) {
      setError(e.message || "Failed to validate code");
    } finally {
      setChecking(false);
    }
  }

  const handleSignup = () => {
    // Store the invite code and redirect to signup
    const trimmedCode = code.trim();
    localStorage.setItem("nexor_invite_code", trimmedCode);
    navigate(`/signup?code=${encodeURIComponent(trimmedCode)}`);
  };

  // Redirect authenticated users to dashboard
  useEffect(() => {
    if (isAuthenticated) {
      navigate("/dashboard");
    }
  }, [isAuthenticated, navigate]);

  // Don't render if authenticated (will redirect via useEffect)
  if (isAuthenticated) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center px-4 relative overflow-hidden">
      {/* Background effects */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/3 w-80 h-80 bg-neon-cyan/5 rounded-full blur-[100px]" />
        <div className="absolute bottom-1/4 right-1/3 w-80 h-80 bg-neon-purple/5 rounded-full blur-[100px]" />
      </div>

      <Card className="w-full max-w-md bg-card/80 backdrop-blur-xl border-border/50 relative z-10">
        <CardHeader className="text-center">
          <div className="mx-auto w-12 h-12 rounded-xl bg-gradient-to-br from-neon-cyan to-neon-purple flex items-center justify-center mb-4">
            <Lock className="w-6 h-6 text-white" />
          </div>
          <CardTitle className="text-2xl font-bold text-foreground">
            {validated ? "Welcome to Nexor Wallet" : "Enter Invite Code"}
          </CardTitle>
          <CardDescription className="text-muted-foreground">
            {validated
              ? "Your invite code has been verified. Sign up to continue."
              : "Nexor Wallet is invite-only. Enter your code to get access."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!validated ? (
            <>
              <div className="space-y-2">
                <Input
                  placeholder="Enter invite code..."
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleCheck()}
                  className="bg-input/50 border-border/50 text-foreground placeholder:text-muted-foreground/50 font-mono"
                />
                {error && (
                  <div className="flex items-center gap-2 text-destructive text-sm">
                    <XCircle className="w-4 h-4" />
                    <span>{error}</span>
                  </div>
                )}
              </div>
              <Button
                onClick={() => handleCheck()}
                disabled={checking || !code.trim()}
                className="w-full bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold hover:opacity-90"
              >
                {checking ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Validating...
                  </>
                ) : (
                  "Validate Code"
                )}
              </Button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 p-3 rounded-lg bg-neon-green/10 border border-neon-green/20">
                <CheckCircle className="w-5 h-5 text-neon-green" />
                <span className="text-sm text-neon-green">Code verified: {code}</span>
              </div>
              <Button
                onClick={handleSignup}
                className="w-full bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold hover:opacity-90 glow-cyan"
              >
                Sign Up & Continue
              </Button>
            </>
          )}

          <div className="text-center pt-2">
            <button
              onClick={() => navigate("/")}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              Back to home
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
