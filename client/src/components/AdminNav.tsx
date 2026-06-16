import { Link, useLocation } from "wouter";
import { LayoutDashboard, Users, Wallet, ShieldCheck, Bell, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/invites", label: "Invites", icon: Users },
  { href: "/admin/balances", label: "Balances", icon: Wallet },
  { href: "/admin/deposit-addresses", label: "Deposit Addresses", icon: MapPin },
  { href: "/admin/kyc", label: "KYC", icon: ShieldCheck },
  { href: "/admin/notifications", label: "Notifications", icon: Bell },
];

export default function AdminNav() {
  const [location] = useLocation();

  return (
    <nav className="flex items-center gap-2 p-1 bg-secondary/30 border border-border/30 rounded-lg overflow-x-auto w-full max-w-full no-scrollbar">
      {navItems.map((item) => {
        const isActive = location === item.href;
        return (
          <Link key={item.href} href={item.href}>
            <div
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors cursor-pointer whitespace-nowrap",
                isActive
                  ? "bg-neon-cyan/20 text-neon-cyan"
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
              )}
            >
              <item.icon className="w-4 h-4" />
              {item.label}
            </div>
          </Link>
        );
      })}
    </nav>
  );
}
