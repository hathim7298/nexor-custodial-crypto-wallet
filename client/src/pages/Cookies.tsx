import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useLocation } from "wouter";

export default function Cookies() {
  const [, navigate] = useLocation();

  return (
    <div className="min-h-screen bg-[#0a0a0f] relative">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/3 right-1/4 w-96 h-96 bg-neon-cyan/3 rounded-full blur-[120px]" />
      </div>

      <nav className="relative z-10 flex items-center justify-between px-6 py-5 max-w-5xl mx-auto">
        <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigate("/")}>
          <img src="/manus-storage/nexor-logo_379520e7.png" alt="Nexor Wallet" className="w-8 h-8 rounded-lg object-contain" />
          <span className="text-lg font-bold gradient-text">Nexor Wallet</span>
        </div>
        <Button variant="ghost" size="sm" onClick={() => navigate("/")} className="text-muted-foreground">
          <ArrowLeft className="w-4 h-4 mr-1" /> Back
        </Button>
      </nav>

      <main className="relative z-10 max-w-3xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold text-foreground mb-2">Cookie Policy</h1>
        <p className="text-sm text-muted-foreground mb-8">Last updated: {new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</p>

        <div className="prose prose-invert prose-sm max-w-none space-y-6">
          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">What Are Cookies</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Cookies are small text files stored on your device when you visit a website. They help websites remember your preferences and maintain your session state.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">Cookies We Use</h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              <strong className="text-foreground">Essential Cookies:</strong> These are required for the application to function. They include session cookies for authentication and CSRF protection tokens. Without these, you cannot use Nexor Wallet.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              <strong className="text-foreground">We Do NOT Use:</strong> Advertising cookies, tracking cookies, third-party analytics cookies, or social media cookies. We respect your privacy and only use what is strictly necessary for the service to operate.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">localStorage Usage</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              In addition to cookies, Nexor Wallet uses your browser's localStorage to store your encrypted wallet data. This data is encrypted with AES-256-GCM and can only be decrypted with your password. We cannot access this data from our servers.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">Managing Cookies</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              You can manage cookies through your browser settings. Note that disabling essential cookies will prevent you from using Nexor Wallet. Clearing your browser's localStorage will remove your encrypted wallet data — ensure you have your seed phrase backed up before doing so.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">Contact</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              For questions about our cookie practices, contact us at: <a href="mailto:privacy@nexorwallet.io" className="text-neon-cyan hover:underline">privacy@nexorwallet.io</a>
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
