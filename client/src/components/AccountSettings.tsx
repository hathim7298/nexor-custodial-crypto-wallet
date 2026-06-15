import { useState, useEffect } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  User,
  Mail,
  Shield,
  Bell,
  Lock,
  Smartphone,
  Copy,
  Check,
  Fingerprint,
  LogOut,
  KeyRound,
  RefreshCw,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  CheckCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  isBiometricEnabled,
  enableBiometric,
  disableBiometric,
  isNativePlatform,
} from "@/lib/biometrics";
import { trpc } from "@/lib/trpc";

const PASSWORD_REQUIREMENTS = [
  { text: "At least 12 characters", regex: /.{12,}/ },
  { text: "One uppercase letter", regex: /[A-Z]/ },
  { text: "One lowercase letter", regex: /[a-z]/ },
  { text: "One number", regex: /[0-9]/ },
  {
    text: "One special character",
    regex: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/,
  },
];

function generateStrongPassword(length = 16): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnpqrstuvwxyz";
  const nums = "23456789";
  const special = "!@#$%^&*()_-+=";
  const all = upper + lower + nums + special;
  const rand = (max: number) => {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return Math.floor((a[0] / (0xffffffff + 1)) * max);
  };
  const pick = (set: string) => set[rand(set.length)];
  const chars = [pick(upper), pick(lower), pick(nums), pick(special)];
  while (chars.length < length) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

export default function AccountSettings() {
  const { user, logout } = useAuth();
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [pushNotificationsEnabled, setPushNotificationsEnabled] = useState(true);
  const [showBiometricDialog, setShowBiometricDialog] = useState(false);
  const [copied, setCopied] = useState(false);

  const changePasswordMutation = trpc.auth.changePassword.useMutation();
  const [showPwDialog, setShowPwDialog] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);

  useEffect(() => {
    if (isNativePlatform()) {
      setBiometricEnabled(isBiometricEnabled());
    }
  }, []);

  const handleBiometricToggle = async (enabled: boolean) => {
    if (!isNativePlatform()) {
      toast.error("Biometrics only available on mobile");
      return;
    }

    try {
      if (enabled) {
        setShowBiometricDialog(true);
      } else {
        disableBiometric();
        setBiometricEnabled(false);
        toast.success("Biometric unlock disabled");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to toggle biometrics");
    }
  };

  const handleBiometricConfirm = async () => {
    try {
      enableBiometric();
      setBiometricEnabled(true);
      setShowBiometricDialog(false);
      toast.success("Biometric unlock enabled");
    } catch (err: any) {
      toast.error(err.message || "Failed to enable biometrics");
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleGeneratePassword = () => {
    const pw = generateStrongPassword();
    setNewPassword(pw);
    setConfirmNewPassword(pw);
    setShowNew(true);
  };

  const resetPasswordForm = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmNewPassword("");
    setShowCurrent(false);
    setShowNew(false);
  };

  const handleChangePassword = async () => {
    if (newPassword !== confirmNewPassword) {
      toast.error("New passwords do not match");
      return;
    }
    if (PASSWORD_REQUIREMENTS.some((r) => !r.regex.test(newPassword))) {
      toast.error("New password does not meet all requirements");
      return;
    }
    setPwLoading(true);
    try {
      await changePasswordMutation.mutateAsync({ currentPassword, newPassword });
      toast.success("Password changed. Please sign in again.");
      setShowPwDialog(false);
      resetPasswordForm();
      setTimeout(() => {
        logout();
        window.location.assign("/login");
      }, 1200);
    } catch (err: any) {
      toast.error(err.message || "Failed to change password");
    } finally {
      setPwLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Profile Card */}
      <Card className="bg-gradient-to-br from-card/80 to-card/40 backdrop-blur border-border/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="w-5 h-5 text-neon-cyan" />
            Profile Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">
              Name
            </label>
            <Input
              value={user?.name || ""}
              disabled
              className="bg-secondary/30 border-border/50 text-foreground"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">
              Email
            </label>
            <div className="flex gap-2">
              <Input
                value={user?.email || ""}
                disabled
                className="bg-secondary/30 border-border/50 text-foreground"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => copyToClipboard(user?.email || "")}
                className="px-3"
              >
                {copied ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </Button>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">
              Account Status
            </label>
            <div className="flex items-center gap-2">
              <Badge className="bg-neon-green/20 text-neon-green border-neon-green/30">
                Active
              </Badge>
              <span className="text-sm text-muted-foreground">
                Joined {new Date(user?.createdAt || Date.now()).toLocaleDateString()}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Security Settings */}
      <Card className="bg-gradient-to-br from-card/80 to-card/40 backdrop-blur border-border/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-neon-purple" />
            Security
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-4 bg-secondary/20 rounded-lg border border-border/20">
            <div className="flex items-start justify-between mb-3">
              <div>
                <p className="text-sm font-semibold text-foreground">Encryption</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Your wallet uses AES-256-GCM encryption with PBKDF2 key derivation
                </p>
              </div>
              <Badge className="bg-neon-green/20 text-neon-green border-neon-green/30 text-xs">
                Enabled
              </Badge>
            </div>
            <div className="text-xs font-mono text-muted-foreground">
              Algorithm: AES-256-GCM | KDF: PBKDF2 (200k iterations)
            </div>
          </div>

          <div className="p-4 bg-secondary/20 rounded-lg border border-border/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Lock className="w-5 h-5 text-neon-cyan" />
                <div>
                  <p className="text-sm font-semibold text-foreground">Password Protection</p>
                  <p className="text-xs text-muted-foreground">
                    Your wallet is protected by your wallet password
                  </p>
                </div>
              </div>
              <Badge className="bg-neon-green/20 text-neon-green border-neon-green/30 text-xs">
                Active
              </Badge>
            </div>
          </div>

          <div className="p-4 bg-secondary/20 rounded-lg border border-border/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <KeyRound className="w-5 h-5 text-neon-purple" />
                <div>
                  <p className="text-sm font-semibold text-foreground">Sign-in Password</p>
                  <p className="text-xs text-muted-foreground">
                    Change the password you use to log in to your account
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowPwDialog(true)}
                className="px-4"
              >
                Change
              </Button>
            </div>
          </div>

          {isNativePlatform() && (
            <div className="p-4 bg-secondary/20 rounded-lg border border-border/20">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Fingerprint className="w-5 h-5 text-neon-green" />
                  <div>
                    <p className="text-sm font-semibold text-foreground">Biometric Unlock</p>
                    <p className="text-xs text-muted-foreground">
                      Unlock your wallet with fingerprint or Face ID
                    </p>
                  </div>
                </div>
                <Switch
                  checked={biometricEnabled}
                  onCheckedChange={handleBiometricToggle}
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card className="bg-gradient-to-br from-card/80 to-card/40 backdrop-blur border-border/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-yellow-400" />
            Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-4 bg-secondary/20 rounded-lg border border-border/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Smartphone className="w-5 h-5 text-neon-cyan" />
                <div>
                  <p className="text-sm font-semibold text-foreground">Push Notifications</p>
                  <p className="text-xs text-muted-foreground">
                    Receive alerts for trades, KYC updates, and announcements
                  </p>
                </div>
              </div>
              <Switch
                checked={pushNotificationsEnabled}
                onCheckedChange={setPushNotificationsEnabled}
              />
            </div>
          </div>

          <div className="p-4 bg-secondary/20 rounded-lg border border-border/20">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-foreground">Email Notifications</p>
                <p className="text-xs text-muted-foreground">
                  Get email updates for important account events
                </p>
              </div>
              <Badge className="bg-gray-500/20 text-gray-300 border-gray-500/30 text-xs">
                Coming Soon
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Danger Zone */}
      <Card className="bg-gradient-to-br from-red-500/10 to-card/40 backdrop-blur border-red-500/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-400">
            <LogOut className="w-5 h-5" />
            Account Actions
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button
            onClick={() => {
              logout();
              window.location.href = "/";
            }}
            variant="destructive"
            className="w-full bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30"
          >
            <LogOut className="w-4 h-4 mr-2" /> Logout
          </Button>
        </CardContent>
      </Card>

      {/* Change Password Dialog */}
      <Dialog
        open={showPwDialog}
        onOpenChange={(open) => {
          setShowPwDialog(open);
          if (!open) resetPasswordForm();
        }}
      >
        <DialogContent className="bg-card border-border/50">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-neon-purple" />
              Change Sign-in Password
            </DialogTitle>
            <DialogDescription>
              Update the password you use to log in. You can generate a strong one
              automatically.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Current Password
              </label>
              <div className="relative">
                <Input
                  type={showCurrent ? "text" : "password"}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="bg-secondary/30 border-border/50 pr-10"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(!showCurrent)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showCurrent ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  New Password
                </label>
                <button
                  type="button"
                  onClick={handleGeneratePassword}
                  className="text-xs text-neon-cyan hover:underline flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" /> Generate
                </button>
              </div>
              <div className="relative">
                <Input
                  type={showNew ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="bg-secondary/30 border-border/50 pr-10 font-mono"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showNew ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Confirm New Password
              </label>
              <Input
                type={showNew ? "text" : "password"}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="bg-secondary/30 border-border/50 font-mono"
                autoComplete="new-password"
              />
            </div>

            {newPassword && (
              <div className="space-y-1 p-3 rounded-lg bg-muted/40 border border-border/40">
                {PASSWORD_REQUIREMENTS.map((req, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs">
                    {req.regex.test(newPassword) ? (
                      <CheckCircle className="w-3 h-3 text-neon-green" />
                    ) : (
                      <AlertCircle className="w-3 h-3 text-muted-foreground" />
                    )}
                    <span
                      className={
                        req.regex.test(newPassword)
                          ? "text-neon-green"
                          : "text-muted-foreground"
                      }
                    >
                      {req.text}
                    </span>
                  </div>
                ))}
                {confirmNewPassword && (
                  <div className="flex items-center gap-2 text-xs pt-1">
                    {newPassword === confirmNewPassword ? (
                      <CheckCircle className="w-3 h-3 text-neon-green" />
                    ) : (
                      <AlertCircle className="w-3 h-3 text-destructive" />
                    )}
                    <span
                      className={
                        newPassword === confirmNewPassword
                          ? "text-neon-green"
                          : "text-destructive"
                      }
                    >
                      Passwords match
                    </span>
                  </div>
                )}
              </div>
            )}

            <Button
              onClick={handleChangePassword}
              disabled={
                pwLoading ||
                !currentPassword ||
                !newPassword ||
                !confirmNewPassword
              }
              className="w-full bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold hover:opacity-90"
            >
              {pwLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Updating...
                </>
              ) : (
                "Update Password"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
