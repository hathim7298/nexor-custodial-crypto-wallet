import { useState, useEffect } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Link } from "wouter";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import {
  ArrowLeft,
  Bell,
  Fingerprint,
  Shield,
  Smartphone,
  Loader2,
} from "lucide-react";
import {
  checkBiometricAvailability,
  isBiometricEnabled,
  enableBiometric,
  disableBiometric,
  getBiometryTypeName,
  isNativePlatform,
} from "@/lib/biometrics";
import {
  isPushSupported,
  isPushEnabled,
  getPushCategories,
  setPushCategories,
  initializePushNotifications,
  disablePushNotifications,
  type PushCategories,
} from "@/lib/pushNotifications";

export default function Settings() {
  const { user, loading, isAuthenticated } = useAuth();
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricType, setBiometricType] = useState<string>("Biometric");
  const [biometricOn, setBiometricOn] = useState(false);
  const [pushOn, setPushOn] = useState(false);
  const [categories, setCategories] = useState<PushCategories>(getPushCategories());
  const [isNative, setIsNative] = useState(false);

  const registerToken = trpc.pushTokens.register.useMutation();

  useEffect(() => {
    const native = isNativePlatform();
    setIsNative(native);
    setBiometricOn(isBiometricEnabled());
    setPushOn(isPushEnabled());
    setCategories(getPushCategories());

    if (native) {
      checkBiometricAvailability().then((result) => {
        setBiometricAvailable(result.isAvailable);
        setBiometricType(getBiometryTypeName(result.biometryType));
      });
    }
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-cyan-400" />
      </div>
    );
  }

  if (!isAuthenticated) {
    window.location.href = getLoginUrl("/settings");
    return null;
  }

  const handleBiometricToggle = async (enabled: boolean) => {
    if (enabled) {
      // User needs to enter their wallet password to enable biometrics
      const password = prompt("Enter your wallet password to enable biometric unlock:");
      if (!password) return;
      enableBiometric(password);
      setBiometricOn(true);
      toast.success(`${biometricType} unlock enabled`);
    } else {
      disableBiometric();
      setBiometricOn(false);
      toast.success(`${biometricType} unlock disabled`);
    }
  };

  const handlePushToggle = async (enabled: boolean) => {
    if (enabled) {
      const success = await initializePushNotifications(
        (token) => {
          // Register token with backend
          registerToken.mutate({
            token,
            platform: /android/i.test(navigator.userAgent) ? "android" : "ios",
          });
        },
        (notification) => {
          toast.info(notification.title || "New notification");
        }
      );
      if (success) {
        setPushOn(true);
        toast.success("Push notifications enabled");
      } else {
        toast.error("Failed to enable push notifications");
      }
    } else {
      await disablePushNotifications();
      setPushOn(false);
      toast.success("Push notifications disabled");
    }
  };

  const handleCategoryToggle = (key: keyof PushCategories, value: boolean) => {
    const updated = { ...categories, [key]: value };
    setCategories(updated);
    setPushCategories(updated);
  };

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white">
      {/* Header */}
      <header className="border-b border-white/10 bg-[#0a0a0f]/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/dashboard">
              <Button variant="ghost" size="icon" className="text-gray-400 hover:text-white">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <h1 className="text-xl font-bold">Settings</h1>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="border-cyan-500/30 text-cyan-400">
              {user?.email || user?.name || "User"}
            </Badge>
          </div>
        </div>
      </header>

      <main className="container py-8 max-w-2xl mx-auto space-y-6">
        {/* Biometric Authentication */}
        <Card className="bg-[#12121a] border-white/10">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-500/10">
                <Fingerprint className="h-5 w-5 text-purple-400" />
              </div>
              <div>
                <CardTitle className="text-white">Biometric Unlock</CardTitle>
                <CardDescription className="text-gray-400">
                  Use {biometricType} to unlock your wallet
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {!isNative ? (
              <div className="p-4 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
                <div className="flex items-center gap-2 text-yellow-400 text-sm">
                  <Smartphone className="h-4 w-4" />
                  <span>Biometric unlock is only available on the mobile app</span>
                </div>
              </div>
            ) : !biometricAvailable ? (
              <div className="p-4 rounded-lg bg-gray-500/10 border border-gray-500/20">
                <p className="text-gray-400 text-sm">
                  No biometric hardware detected on this device
                </p>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <Label htmlFor="biometric-toggle" className="text-gray-300">
                  Enable {biometricType}
                </Label>
                <Switch
                  id="biometric-toggle"
                  checked={biometricOn}
                  onCheckedChange={handleBiometricToggle}
                />
              </div>
            )}
            <p className="text-xs text-gray-500">
              When enabled, you can unlock your wallet using biometric authentication instead of typing your password.
              Your password is securely stored on-device and protected by the device&apos;s secure enclave.
            </p>
          </CardContent>
        </Card>

        {/* Push Notifications */}
        <Card className="bg-[#12121a] border-white/10">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-cyan-500/10">
                <Bell className="h-5 w-5 text-cyan-400" />
              </div>
              <div>
                <CardTitle className="text-white">Push Notifications</CardTitle>
                <CardDescription className="text-gray-400">
                  Get notified about trades, KYC updates, and more
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {!isPushSupported() ? (
              <div className="p-4 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
                <div className="flex items-center gap-2 text-yellow-400 text-sm">
                  <Smartphone className="h-4 w-4" />
                  <span>Push notifications are only available on the mobile app</span>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <Label htmlFor="push-toggle" className="text-gray-300">
                    Enable Push Notifications
                  </Label>
                  <Switch
                    id="push-toggle"
                    checked={pushOn}
                    onCheckedChange={handlePushToggle}
                  />
                </div>

                {pushOn && (
                  <>
                    <Separator className="bg-white/10" />
                    <p className="text-sm text-gray-400 font-medium">Notification Categories</p>

                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <Label className="text-gray-300">Trade Confirmations</Label>
                          <p className="text-xs text-gray-500">Buy/sell order notifications</p>
                        </div>
                        <Switch
                          checked={categories.trades}
                          onCheckedChange={(v) => handleCategoryToggle("trades", v)}
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <Label className="text-gray-300">KYC Updates</Label>
                          <p className="text-xs text-gray-500">Identity verification status changes</p>
                        </div>
                        <Switch
                          checked={categories.kyc}
                          onCheckedChange={(v) => handleCategoryToggle("kyc", v)}
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <Label className="text-gray-300">System Alerts</Label>
                          <p className="text-xs text-gray-500">Security and maintenance notifications</p>
                        </div>
                        <Switch
                          checked={categories.system}
                          onCheckedChange={(v) => handleCategoryToggle("system", v)}
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <Label className="text-gray-300">Promotions</Label>
                          <p className="text-xs text-gray-500">New features and special offers</p>
                        </div>
                        <Switch
                          checked={categories.promotions}
                          onCheckedChange={(v) => handleCategoryToggle("promotions", v)}
                        />
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Security */}
        <Card className="bg-[#12121a] border-white/10">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-500/10">
                <Shield className="h-5 w-5 text-green-400" />
              </div>
              <div>
                <CardTitle className="text-white">Security</CardTitle>
                <CardDescription className="text-gray-400">
                  Manage your account security settings
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 rounded-lg bg-green-500/5 border border-green-500/10">
              <div className="flex items-center gap-2 mb-2">
                <Shield className="h-4 w-4 text-green-400" />
                <span className="text-green-400 text-sm font-medium">Client-Side Encryption Active</span>
              </div>
              <p className="text-xs text-gray-500">
                Your wallet keys are encrypted with AES-256-GCM using PBKDF2 (200,000 iterations).
                Private keys never leave your device.
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-400">Encryption</span>
                <Badge className="bg-green-500/10 text-green-400 border-green-500/20">AES-256-GCM</Badge>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-400">Key Derivation</span>
                <Badge className="bg-green-500/10 text-green-400 border-green-500/20">PBKDF2 200K</Badge>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-400">Key Storage</span>
                <Badge className="bg-green-500/10 text-green-400 border-green-500/20">Local Only</Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
