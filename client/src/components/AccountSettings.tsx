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
} from "lucide-react";
import { toast } from "sonner";
import {
  isBiometricEnabled,
  enableBiometric,
  disableBiometric,
  isNativePlatform,
} from "@/lib/biometrics";

export default function AccountSettings() {
  const { user, logout } = useAuth();
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [pushNotificationsEnabled, setPushNotificationsEnabled] = useState(true);
  const [showBiometricDialog, setShowBiometricDialog] = useState(false);
  const [copied, setCopied] = useState(false);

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
      // For now, just enable biometric flag
      // In production, would prompt for password and store encrypted
      enableBiometric("");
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
                    Your wallet is protected by a strong password
                  </p>
                </div>
              </div>
              <Badge className="bg-neon-green/20 text-neon-green border-neon-green/30 text-xs">
                Active
              </Badge>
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
    </div>
  );
}
