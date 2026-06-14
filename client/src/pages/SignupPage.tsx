import { useState, useEffect, useRef } from "react";
import { useLocation, useSearch } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Lock, Mail, Eye, EyeOff, Loader2, CheckCircle, AlertCircle, Copy, Check } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";

type SignupStep = "invite" | "password" | "success";

export default function SignupPage() {
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const codeFromUrl = params.get("code") || "";
  // Owner bootstrap shortcut: `/signup?owner=1` skips the invite step so the
  // configured owner can create the first admin account with just email +
  // password. The server still enforces who actually becomes an admin.
  const isOwnerSetup = params.get("owner") === "1";

  // Step 1: Invite Code
  const [code, setCode] = useState(codeFromUrl);
  const [codeValidated, setCodeValidated] = useState(false);
  const [checkingCode, setCheckingCode] = useState(false);
  const [codeError, setCodeError] = useState("");

  // Step 2: Password
  const [email, setEmail] = useState("");
  const [bootstrapToken, setBootstrapToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");



  // Mutations
  const checkMutation = trpc.invite.check.useMutation();
  const setupMutation = trpc.auth.setupAccount.useMutation();
  
  // Store setup data temporarily
  const [setupData, setSetupData] = useState<{ inviteCode: string; email: string; password: string } | null>(null);

  const [step, setStep] = useState<SignupStep>(isOwnerSetup ? "password" : "invite");
  const [loading, setLoading] = useState(false);

  const passwordRequirements = [
    { text: "At least 12 characters", regex: /.{12,}/ },
    { text: "One uppercase letter", regex: /[A-Z]/ },
    { text: "One lowercase letter", regex: /[a-z]/ },
    { text: "One number", regex: /[0-9]/ },
    { text: "One special character", regex: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/ },
  ];

  const passwordStrength = passwordRequirements.filter(req => req.regex.test(password)).length;
  const passwordsMatch = password === confirmPassword && password.length > 0;

  // Auto-validate if code comes from URL
  useEffect(() => {
    if (codeFromUrl && !codeValidated) {
      handleValidateCode(codeFromUrl);
    }
  }, [codeFromUrl]);

  // Redirect authenticated users
  useEffect(() => {
    if (isAuthenticated) {
      navigate("/dashboard");
    }
  }, [isAuthenticated, navigate]);

  const handleValidateCode = async (codeToCheck?: string) => {
    const checkCode = (codeToCheck ?? code).trim();
    if (!checkCode) {
      setCodeError("Please enter an invite code");
      return;
    }
    setCheckingCode(true);
    setCodeError("");
    try {
      const result = await checkMutation.mutateAsync({ code: checkCode });
      if (result.valid) {
        setCodeValidated(true);
        setStep("password");
        toast.success("Invite code accepted!");
      } else {
        setCodeError(result.reason || "Invalid code");
      }
    } catch (e: any) {
      setCodeError(e.message || "Failed to validate code");
    } finally {
      setCheckingCode(false);
    }
  };

  const handleSetupPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");

    if (!email.trim()) {
      setPasswordError("Email is required");
      return;
    }

    if (passwordStrength < passwordRequirements.length) {
      setPasswordError("Password does not meet all requirements");
      return;
    }

    if (!passwordsMatch) {
      setPasswordError("Passwords do not match");
      return;
    }

    if (isOwnerSetup && !bootstrapToken.trim()) {
      setPasswordError("Setup token is required");
      return;
    }

    setLoading(true);
    // In owner-bootstrap mode there is no invite; send a placeholder the server
    // ignores for the configured owner email.
    const trimmedCode = isOwnerSetup ? "owner-bootstrap" : code.trim();
    try {
      const result = await setupMutation.mutateAsync({
        inviteCode: trimmedCode,
        email,
        password,
        bootstrapToken: isOwnerSetup ? bootstrapToken.trim() : undefined,
      });
      setSetupData({ inviteCode: trimmedCode, email, password });
      setStep("success");
      toast.success("Account created successfully!");
      // Owner accounts aren't auto-logged-in; send them to sign in.
      setTimeout(() => navigate(isOwnerSetup ? "/login" : "/dashboard"), 2000);
    } catch (error: any) {
      setPasswordError(error.message || "Failed to create account");
      toast.error(error.message || "Failed to create account");
    } finally {
      setLoading(false);
    }
  };



  const handleFinish = () => {
    setStep("success");
    setTimeout(() => navigate("/dashboard"), 2000);
  };

  if (isAuthenticated) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center px-4 relative overflow-hidden py-8">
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
            {step === "invite" && "Enter Invite Code"}
            {step === "password" && (isOwnerSetup ? "Create Owner Account" : "Create Your Account")}
            {step === "success" && "Welcome!"}
          </CardTitle>
          <CardDescription className="text-muted-foreground text-xs mt-2">
            {step === "invite" && "Nexor Wallet is invite-only"}
            {step === "password" && (isOwnerSetup ? "Set up your admin account" : "Create a secure password")}
            {step === "success" && "Account created successfully!"}
          </CardDescription>


        </CardHeader>

        <CardContent className="space-y-4">
          {/* Step 1: Invite Code */}
          {step === "invite" && (
            <form onSubmit={(e) => { e.preventDefault(); handleValidateCode(); }} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Invite Code</label>
                <Input
                  placeholder="Enter your invite code..."
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleValidateCode()}
                  className="bg-input/50 border-border/50 text-foreground placeholder:text-muted-foreground/50 font-mono"
                />
                {codeError && (
                  <div className="flex items-center gap-2 text-destructive text-sm">
                    <AlertCircle className="w-4 h-4" />
                    <span>{codeError}</span>
                  </div>
                )}
              </div>
              <Button
                type="submit"
                disabled={checkingCode || !code.trim()}
                className="w-full bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold hover:opacity-90"
              >
                {checkingCode ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Validating...
                  </>
                ) : (
                  "Validate Code"
                )}
              </Button>
            </form>
          )}

          {/* Step 2: Password */}
          {step === "password" && (
            <form onSubmit={handleSetupPassword} className="space-y-4">
              {isOwnerSetup && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground flex items-center gap-2">
                    <Lock className="w-4 h-4" />
                    Setup Token
                  </label>
                  <Input
                    type="password"
                    placeholder="Paste your one-time setup token"
                    value={bootstrapToken}
                    onChange={(e) => setBootstrapToken(e.target.value)}
                    className="bg-input/50 border-border/50 text-foreground placeholder:text-muted-foreground/50 font-mono"
                    autoComplete="off"
                    spellCheck="false"
                    required
                  />
                </div>
              )}
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  Email
                </label>
                <Input
                  type="email"
                  placeholder="your@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="bg-input/50 border-border/50 text-foreground placeholder:text-muted-foreground/50"
                  autoComplete="off"
                  spellCheck="false"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground flex items-center gap-2">
                  <Lock className="w-4 h-4" />
                  Password
                </label>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="bg-input/50 border-border/50 text-foreground placeholder:text-muted-foreground/50 pr-10"
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Password Requirements */}
              {password && (
                <div className="space-y-2 p-3 rounded-lg bg-muted/50 border border-border/50">
                  <p className="text-xs font-semibold text-foreground">Password Requirements:</p>
                  <div className="space-y-1">
                    {passwordRequirements.map((req, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs">
                        {req.regex.test(password) ? (
                          <CheckCircle className="w-3 h-3 text-neon-green" />
                        ) : (
                          <AlertCircle className="w-3 h-3 text-muted-foreground" />
                        )}
                        <span className={req.regex.test(password) ? "text-neon-green" : "text-muted-foreground"}>
                          {req.text}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground flex items-center gap-2">
                  <Lock className="w-4 h-4" />
                  Confirm Password
                </label>
                <div className="relative">
                  <Input
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="••••••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="bg-input/50 border-border/50 text-foreground placeholder:text-muted-foreground/50 pr-10"
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {confirmPassword && !passwordsMatch && (
                  <div className="flex items-center gap-2 text-destructive text-sm">
                    <AlertCircle className="w-4 h-4" />
                    <span>Passwords do not match</span>
                  </div>
                )}
                {confirmPassword && passwordsMatch && (
                  <div className="flex items-center gap-2 text-neon-green text-sm">
                    <CheckCircle className="w-4 h-4" />
                    <span>Passwords match</span>
                  </div>
                )}
              </div>

              {passwordError && (
                <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                  <p className="text-sm text-destructive">{passwordError}</p>
                </div>
              )}

              <Button
                type="submit"
                disabled={loading || passwordStrength < passwordRequirements.length || !passwordsMatch}
                className="w-full bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold hover:opacity-90"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Creating Account...
                  </>
                ) : (
                  "Create Account"
                )}
              </Button>
            </form>
          )}



          {/* Step 5: Success */}
          {step === "success" && (
            <div className="flex flex-col items-center justify-center py-8 space-y-4">
              <div className="w-16 h-16 rounded-full bg-neon-green/10 border border-neon-green/20 flex items-center justify-center">
                <CheckCircle className="w-8 h-8 text-neon-green" />
              </div>
              <p className="text-center text-sm text-muted-foreground">
                Account created successfully! Redirecting to your dashboard...
              </p>
            </div>
          )}

          {/* Back button */}
          {step !== "success" && (
            <div className="text-center pt-2">
              <button
                onClick={() => {
                  if (step === "password" && !isOwnerSetup) {
                    setStep("invite");
                    setCodeValidated(false);
                  } else {
                    navigate("/");
                  }
                }}
                className="text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                {step === "invite" ? "Back to home" : "Back"}
              </button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
