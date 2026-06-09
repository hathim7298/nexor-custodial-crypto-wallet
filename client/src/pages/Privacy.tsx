import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useLocation } from "wouter";

export default function Privacy() {
  const [, navigate] = useLocation();

  return (
    <div className="min-h-screen bg-[#0a0a0f] relative">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-neon-cyan/3 rounded-full blur-[120px]" />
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
        <h1 className="text-3xl font-bold text-foreground mb-2">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground mb-8">Last updated: {new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</p>

        <div className="prose prose-invert prose-sm max-w-none space-y-6">
          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">1. Introduction</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Nexor Wallet ("we," "our," or "us") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our multi-chain HD wallet application. Please read this policy carefully. By using Nexor Wallet, you agree to the collection and use of information in accordance with this policy.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">2. Information We Collect</h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              <strong className="text-foreground">Account Information:</strong> When you register, we collect your name, email address, and identity verification documents as part of our KYC (Know Your Customer) process.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              <strong className="text-foreground">Authentication Data:</strong> We store session tokens and authentication state to maintain your login.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              <strong className="text-foreground">What We Do NOT Collect:</strong> We never collect, store, or transmit your seed phrases, private keys, or wallet mnemonics. All cryptographic operations occur exclusively in your browser. Your encrypted vault data is stored only in your browser's localStorage.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">3. How We Use Your Information</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We use the information we collect to: provide and maintain our service; verify your identity for regulatory compliance; process your transactions and manage your account; communicate with you about service updates; detect and prevent fraud or unauthorized access; comply with legal obligations.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">4. Data Security</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We implement industry-standard security measures to protect your personal information. All data in transit is encrypted using TLS. Your wallet data is encrypted using AES-256-GCM with PBKDF2 key derivation (200,000 iterations) and stored exclusively in your browser. We employ strict access controls and regular security audits.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">5. Data Retention</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We retain your account information for as long as your account is active or as needed to provide services. KYC documentation is retained as required by applicable regulations. You may request deletion of your account data by contacting our support team.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">6. Third-Party Services</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We may use third-party services for analytics, email communication, and market data. These services have their own privacy policies. We do not share your private keys or wallet data with any third party. Optional integrations (Circle, SendGrid, CoinMarketCap, Etherscan) are used only for service enhancement and never receive your cryptographic material.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">7. Your Rights</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              You have the right to: access the personal data we hold about you; request correction of inaccurate data; request deletion of your data (subject to legal requirements); object to processing of your data; request data portability; withdraw consent at any time.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">8. Cookies</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We use essential cookies for authentication and session management. We do not use tracking cookies or third-party advertising cookies. You can manage cookie preferences through your browser settings.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">9. Contact Us</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              If you have questions about this Privacy Policy, please contact us at: <a href="mailto:privacy@nexorwallet.io" className="text-neon-cyan hover:underline">privacy@nexorwallet.io</a>
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
