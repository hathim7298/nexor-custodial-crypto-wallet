import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useLocation } from "wouter";

export default function Disclaimer() {
  const [, navigate] = useLocation();

  return (
    <div className="min-h-screen bg-[#0a0a0f] relative">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute bottom-0 left-1/3 w-96 h-96 bg-neon-green/3 rounded-full blur-[120px]" />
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
        <h1 className="text-3xl font-bold text-foreground mb-2">Disclaimer</h1>
        <p className="text-sm text-muted-foreground mb-8">Last updated: {new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</p>

        <div className="prose prose-invert prose-sm max-w-none space-y-6">
          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">General Disclaimer</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Nexor Wallet is a non-custodial cryptocurrency wallet tool. The information and services provided through this application are for general informational purposes only. Nothing on this platform constitutes financial advice, investment advice, trading advice, or any other sort of advice.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">Risk Warning</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Cryptocurrency trading and holding involves substantial risk of loss. The value of digital assets can fluctuate significantly and you may lose some or all of your investment. You should carefully consider whether trading or holding cryptocurrencies is suitable for you in light of your financial condition. Past performance is not indicative of future results.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">No Custody</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Nexor Wallet does not hold, store, or manage any user funds. All private keys and seed phrases are generated and encrypted exclusively on your device. We have no ability to access, recover, or control your cryptocurrency assets. Loss of your seed phrase or password means permanent loss of access to your funds.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">Market Data</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Market data displayed on this platform is sourced from third-party providers and may be delayed or inaccurate. We do not guarantee the accuracy, completeness, or timeliness of any market data. Trading decisions should not be based solely on information displayed in this application.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">No Warranty</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              This service is provided on an "as is" and "as available" basis without any warranties of any kind, either express or implied. We do not warrant that the service will be uninterrupted, secure, or error-free.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
