import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Lock, Mail, Eye, EyeOff, Loader2, CheckCircle, AlertCircle, LogIn } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { redirectToOAuth } from "@/const";

type LoginStep = "credentials" | "2fa" | "success";

export default function LoginPage() {
  const [, navigate] = useLocation();
  const [step, setStep] = useState<LoginStep>("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [twoFACode, setTwoFACode] = useState("");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [oauthRelogin, setOauthRelogin] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("expired") === "1") {
      setSessionExpired(true);
      // OAuth users have no password — offer them the OAuth flow instead.
      setOauthRelogin(params.get("method") === "oauth");
      toast.info("Your session expired. Please sign in again.");
    }
  }, []);

  const loginMutation = trpc.auth.loginWithPassword.useMutation();
  const verify2FAMutation = trpc.auth.verify2FA.useMutation();

  const passwordRequirements = [
    { text: "At least 12 characters", regex: /.{12,}/ },
    { text: "One uppercase letter", regex: /[A-Z]/ },
    { text: "One lowercase letter", regex: /[a-z]/ },
    { text: "One number", regex: /[0-9]/ },
    { text: "One special character", regex: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/ },
  ];

  const passwordStrength = passwordRequirements.filter(req => req.regex.test(password)).length;

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setErrors([]);
    setLoading(true);

    try {
      const result = await loginMutation.mutateAsync({ email, password });
      if (result.requires2FA) {
        setStep("2fa");
        toast.success("Check your authenticator app for the 6-digit code");
      } else {
        setStep("success");
        // Use a full-page load (not client-side navigation) so the auth.me
        // query re-runs fresh with the newly-set session cookie. A client-side
        // navigate would keep the stale "unauthenticated" auth.me result and the
        // dashboard guard would bounce the user into the OAuth flow.
        setTimeout(() => {
          window.location.assign("/dashboard");
        }, 2000);
      }
    } catch (error: any) {
      const errorMessage = error.message || "Login failed";
      setErrors([errorMessage]);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  }

  async function handleOAuthRelogin() {
    setErrors([]);
    setLoading(true);
    try {
      await redirectToOAuth();
    } catch (error: any) {
      const errorMessage = error.message || "Failed to start sign-in";
      setErrors([errorMessage]);
      toast.error(errorMessage);
      setLoading(false);
    }
  }

  async function handle2FA(e: React.FormEvent) {
    e.preventDefault();
    setErrors([]);
    setLoading(true);

    try {
      await verify2FAMutation.mutateAsync({ email, code: twoFACode });
      setStep("success");
      // Full-page load so auth.me re-runs with the new session cookie (see note
      // in handleLogin); a client-side navigate keeps the stale auth state.
      setTimeout(() => {
        window.location.assign("/dashboard");
      }, 2000);
    } catch (error: any) {
      const errorMessage = error.message || "2FA verification failed";
      setErrors([errorMessage]);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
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
            {step === "credentials" && "Sign In"}
            {step === "2fa" && "Verify 2FA"}
            {step === "success" && "Welcome Back"}
          </CardTitle>
          <CardDescription className="text-muted-foreground">
            {step === "credentials" && oauthRelogin && "Continue with your original sign-in provider"}
            {step === "credentials" && !oauthRelogin && "Secure access to your Nexor Wallet"}
            {step === "2fa" && "Enter the code from your authenticator app"}
            {step === "success" && "Redirecting to your dashboard..."}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {step === "credentials" && sessionExpired && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
              <p className="text-sm text-amber-500">
                Your session expired. Please sign in again to continue.
              </p>
            </div>
          )}

          {step === "credentials" && oauthRelogin && (
            <div className="space-y-4">
              {errors.length > 0 && (
                <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                  {errors.map((error, i) => (
                    <p key={i} className="text-sm text-destructive">
                      {error}
                    </p>
                  ))}
                </div>
              )}

              <Button
                type="button"
                onClick={handleOAuthRelogin}
                disabled={loading}
                className="w-full bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold hover:opacity-90"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Redirecting...
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4 mr-2" />
                    Continue to sign in
                  </>
                )}
              </Button>
            </div>
          )}

          {step === "credentials" && !oauthRelogin && (
            <form onSubmit={handleLogin} className="space-y-4">
              {/* Email Input */}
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
                  required
                />
              </div>

              {/* Password Input */}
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
                  <div className="mt-2 h-1 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-neon-cyan to-neon-purple transition-all"
                      style={{ width: `${(passwordStrength / passwordRequirements.length) * 100}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Errors */}
              {errors.length > 0 && (
                <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                  {errors.map((error, i) => (
                    <p key={i} className="text-sm text-destructive">
                      {error}
                    </p>
                  ))}
                </div>
              )}

              <Button
                type="submit"
                disabled={loading || passwordStrength < passwordRequirements.length}
                className="w-full bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold hover:opacity-90"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Signing In...
                  </>
                ) : (
                  "Sign In"
                )}
              </Button>
            </form>
          )}

          {step === "2fa" && (
            <form onSubmit={handle2FA} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">
                  6-Digit Code
                </label>
                <Input
                  type="text"
                  placeholder="000000"
                  value={twoFACode}
                  onChange={(e) => setTwoFACode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  maxLength={6}
                  className="bg-input/50 border-border/50 text-foreground placeholder:text-muted-foreground/50 text-center text-2xl tracking-widest font-mono"
                  autoFocus
                />
              </div>

              {errors.length > 0 && (
                <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                  {errors.map((error, i) => (
                    <p key={i} className="text-sm text-destructive">
                      {error}
                    </p>
                  ))}
                </div>
              )}

              <Button
                type="submit"
                disabled={loading || twoFACode.length !== 6}
                className="w-full bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold hover:opacity-90"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  "Verify"
                )}
              </Button>
            </form>
          )}

          {step === "success" && (
            <div className="flex flex-col items-center justify-center py-8 space-y-4">
              <div className="w-16 h-16 rounded-full bg-neon-green/10 border border-neon-green/20 flex items-center justify-center">
                <CheckCircle className="w-8 h-8 text-neon-green" />
              </div>
              <p className="text-center text-sm text-muted-foreground">
                Login successful! Redirecting to your dashboard...
              </p>
            </div>
          )}

          {step === "credentials" && (
            <div className="text-center pt-2 space-y-2">
              {sessionExpired && (
                <div>
                  <button
                    onClick={() => {
                      setErrors([]);
                      setOauthRelogin((prev) => !prev);
                    }}
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors underline underline-offset-4"
                  >
                    {oauthRelogin
                      ? "Sign in with email and password instead"
                      : "Use a different sign-in method"}
                  </button>
                </div>
              )}
              <div>
                <button
                  onClick={() => navigate("/")}
                  className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  Back to home
                </button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
