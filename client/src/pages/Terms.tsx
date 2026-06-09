import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useLocation } from "wouter";

export default function Terms() {
  const [, navigate] = useLocation();

  return (
    <div className="min-h-screen bg-[#0a0a0f] relative">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-neon-purple/3 rounded-full blur-[120px]" />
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
        <h1 className="text-3xl font-bold text-foreground mb-2">Terms of Service</h1>
        <p className="text-sm text-muted-foreground mb-8">Last updated: {new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</p>

        <div className="prose prose-invert prose-sm max-w-none space-y-6">
          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">1. Acceptance of Terms</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              By accessing or using Nexor Wallet, you agree to be bound by these Terms of Service. If you do not agree to these terms, you may not use our service. Nexor Wallet is an invite-only platform; your access is conditional upon receiving a valid invitation and completing identity verification.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">2. Description of Service</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Nexor Wallet is a non-custodial, client-side multi-chain HD wallet application. We provide tools for generating, encrypting, and managing cryptocurrency wallet addresses. We do not hold, control, or have access to your private keys, seed phrases, or cryptocurrency assets. You are solely responsible for the security of your wallet credentials.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">3. User Responsibilities</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              You are responsible for: maintaining the confidentiality of your seed phrase and wallet password; all activities that occur under your account; ensuring your device and browser are secure; backing up your seed phrase in a safe location; complying with all applicable laws and regulations in your jurisdiction.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">4. KYC and Compliance</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              All users must complete identity verification (KYC) before accessing trading and withdrawal features. You agree to provide accurate and truthful information during the verification process. We reserve the right to restrict or terminate accounts that fail verification or are found to be in violation of applicable regulations.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">5. Invite System</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Access to Nexor Wallet is granted through invite codes. Invite codes are non-transferable unless explicitly permitted. We reserve the right to revoke invite codes and associated accounts at our discretion. Sharing invite codes in violation of our guidelines may result in account termination.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">6. Non-Custodial Nature</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Nexor Wallet is a non-custodial service. We do not store, manage, or have access to your private keys or cryptocurrency assets. If you lose your seed phrase or wallet password, we cannot recover your wallet or assets. You acknowledge and accept this risk by using our service.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">7. Limitation of Liability</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Nexor Wallet is provided "as is" without warranties of any kind. We are not liable for: loss of cryptocurrency assets due to user error; unauthorized access resulting from compromised credentials; service interruptions or technical failures; losses resulting from market volatility; any indirect, incidental, or consequential damages.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">8. Prohibited Activities</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              You agree not to: use the service for money laundering or terrorist financing; attempt to reverse-engineer or compromise the application; share your account credentials with others; use automated tools to access the service without permission; violate any applicable laws or regulations.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">9. Termination</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We reserve the right to suspend or terminate your account at any time for violation of these terms. Upon termination, your encrypted wallet data remains in your browser's localStorage and is accessible independently of our service.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">10. Changes to Terms</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We may update these terms from time to time. Continued use of Nexor Wallet after changes constitutes acceptance of the new terms. We will notify users of significant changes via in-app notifications.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-3">11. Contact</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              For questions about these Terms of Service, contact us at: <a href="mailto:legal@nexorwallet.io" className="text-neon-cyan hover:underline">legal@nexorwallet.io</a>
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
