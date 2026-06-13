import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import {
  Shield,
  Lock,
  Wallet,
  ArrowRight,
  Zap,
  Globe,
  Eye,
  EyeOff,
  Key,
  Server,
  Fingerprint,
  CheckCircle,
  ChevronDown,
  ExternalLink,
  Mail,
  Github,
  Twitter,
} from "lucide-react";
import { useLocation } from "wouter";
import { useState, useEffect } from "react";

const CHAINS = [
  { symbol: "BTC", name: "Bitcoin", color: "#F7931A" },
  { symbol: "ETH", name: "Ethereum", color: "#627EEA" },
  { symbol: "BNB", name: "BNB Chain", color: "#F3BA2F" },
  { symbol: "MATIC", name: "Polygon", color: "#8247E5" },
  { symbol: "AVAX", name: "Avalanche", color: "#E84142" },
  { symbol: "ARB", name: "Arbitrum", color: "#28A0F0" },
  { symbol: "OP", name: "Optimism", color: "#FF0420" },
  { symbol: "BASE", name: "Base", color: "#0052FF" },
  { symbol: "SOL", name: "Solana", color: "#9945FF" },
  { symbol: "ATOM", name: "Cosmos", color: "#2E3148" },
  { symbol: "LTC", name: "Litecoin", color: "#345D9D" },
  { symbol: "TRX", name: "Tron", color: "#FF0013" },
];

const STATS = [
  { value: "12", label: "Blockchains", suffix: "" },
  { value: "256", label: "Bit Encryption", suffix: "-bit" },
  { value: "200K", label: "PBKDF2 Iterations", suffix: "" },
  { value: "0", label: "Server Key Exposure", suffix: "" },
];

const STEPS = [
  {
    step: "01",
    title: "Get Invited",
    description: "Receive an exclusive invite code from an existing member or admin to join Nexor Wallet.",
    icon: Key,
  },
  {
    step: "02",
    title: "Create Your Vault",
    description: "Generate a BIP39 mnemonic seed phrase directly in your browser. Choose 12 or 24 words.",
    icon: Wallet,
  },
  {
    step: "03",
    title: "Encrypt & Store",
    description: "Your seed is encrypted with AES-256-GCM using a password-derived key. Stored locally only.",
    icon: Lock,
  },
  {
    step: "04",
    title: "Access All Chains",
    description: "Derive addresses across 12 blockchains from a single seed. Send, receive, and manage assets.",
    icon: Globe,
  },
];

const SECURITY_FEATURES = [
  {
    title: "Zero-Knowledge Architecture",
    description: "Private keys are generated and stored exclusively in your browser. Our servers never see your seed phrase or private keys.",
    icon: EyeOff,
    iconBoxClass: "bg-neon-cyan/10 border-neon-cyan/30",
    iconClass: "text-neon-cyan",
  },
  {
    title: "Strong Encryption Standard",
    description: "AES-256-GCM with PBKDF2 key derivation at 200,000 iterations. The vault's security is only as strong as the password you choose — use a long, unique password to protect your seed phrase.",
    icon: Shield,
    iconBoxClass: "bg-neon-green/10 border-neon-green/30",
    iconClass: "text-neon-green",
  },
  {
    title: "BIP39 Standard Compliance",
    description: "Industry-standard mnemonic generation ensures your wallet is compatible with other HD wallets and recovery tools.",
    icon: Fingerprint,
    iconBoxClass: "bg-neon-purple/10 border-neon-purple/30",
    iconClass: "text-neon-purple",
  },
  {
    title: "No Server Dependencies",
    description: "Even if our servers go offline, your encrypted vault remains accessible in your browser's local storage.",
    icon: Server,
    iconBoxClass: "bg-neon-cyan/10 border-neon-cyan/30",
    iconClass: "text-neon-cyan",
  },
];

const FAQS = [
  {
    q: "How is my seed phrase protected?",
    a: "Your seed phrase is encrypted using AES-256-GCM with a key derived from your password via PBKDF2 (200,000 iterations). The encrypted data is stored only in your browser's localStorage — it never leaves your device.",
  },
  {
    q: "What happens if I lose my password?",
    a: "If you lose your unlock password, you can still recover your wallet using your original seed phrase backup. We strongly recommend storing your seed phrase in a secure offline location.",
  },
  {
    q: "Why is Nexor Wallet invite-only?",
    a: "The invite system ensures a controlled, secure user base and prevents abuse. It also allows us to maintain high-quality support for every user.",
  },
  {
    q: "Which blockchains are supported?",
    a: "Nexor Wallet supports 12 chains: Bitcoin (SegWit), Ethereum, BNB Chain, Polygon, Avalanche, Arbitrum, Optimism, Base, Solana, Cosmos, Litecoin, and Tron.",
  },
  {
    q: "Can Nexor Wallet access my private keys?",
    a: "No. All cryptographic operations happen exclusively in your browser. Our servers handle authentication and invite management only — never your keys or seed phrases.",
  },
  {
    q: "Is KYC required?",
    a: "Yes. To comply with regulations and protect all users, we require identity verification before you can access trading and withdrawal features.",
  },
];

export default function Home() {
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [animatedStats, setAnimatedStats] = useState(false);

  useEffect(() => {
    // Set SEO title
    document.title = "Nexor Wallet - Secure Multi-Chain HD Crypto Wallet | Invite-Only";
    
    // Update meta description
    const metaDescription = document.querySelector('meta[name="description"]');
    if (metaDescription) {
      metaDescription.setAttribute('content', 'Nexor Wallet is a secure, invite-only multi-chain HD cryptocurrency wallet. Manage Bitcoin, Ethereum, Solana, and 9 other blockchains with client-side encryption. Zero server key exposure.');
    }

    // Add keywords meta tag
    let metaKeywords = document.querySelector('meta[name="keywords"]');
    if (!metaKeywords) {
      metaKeywords = document.createElement('meta');
      metaKeywords.setAttribute('name', 'keywords');
      document.head.appendChild(metaKeywords);
    }
    metaKeywords.setAttribute('content', 'crypto wallet, multi-chain wallet, HD wallet, BIP39, Bitcoin, Ethereum, Solana, non-custodial wallet, secure wallet, encrypted wallet, blockchain wallet, invite-only, digital assets, cryptocurrency management, web3 wallet');
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setAnimatedStats(true), 500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="min-h-screen bg-[#0a0a0f] relative overflow-hidden">
      {/* Background effects */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-neon-cyan/5 rounded-full blur-[150px] animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-neon-purple/5 rounded-full blur-[130px]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-neon-green/3 rounded-full blur-[180px]" />
        {/* Grid overlay */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(0,255,255,0.015)_1px,transparent_1px),linear-gradient(90deg,rgba(0,255,255,0.015)_1px,transparent_1px)] bg-[size:60px_60px]" />
      </div>

      {/* Nav */}
      <nav className="relative z-10 flex items-center justify-between px-6 py-5 max-w-7xl mx-auto">
        <div className="flex items-center gap-2.5">
          <img src="/nexor-logo.png" alt="Nexor Wallet" className="w-10 h-10 rounded-lg object-contain" />
          <span className="text-xl font-bold gradient-text">Nexor Wallet</span>
        </div>
        <div className="flex items-center gap-4">
          <a href="#features" className="text-sm text-muted-foreground hover:text-foreground transition-colors hidden md:block">Features</a>
          <a href="#security" className="text-sm text-muted-foreground hover:text-foreground transition-colors hidden md:block">Security</a>
          <a href="#faq" className="text-sm text-muted-foreground hover:text-foreground transition-colors hidden md:block">FAQ</a>
          {isAuthenticated ? (
            <Button
              onClick={() => navigate("/dashboard")}
              className="bg-neon-cyan/10 border border-neon-cyan/30 text-neon-cyan hover:bg-neon-cyan/20 transition-all duration-200"
            >
              Dashboard <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          ) : (
            <Button
              onClick={() => navigate("/invite")}
              className="bg-neon-cyan/10 border border-neon-cyan/30 text-neon-cyan hover:bg-neon-cyan/20 transition-all duration-200"
            >
              Get Access
            </Button>
          )}
        </div>
      </nav>

      {/* ═══════════ HERO SECTION ═══════════ */}
      <section className="relative z-10 flex flex-col items-center justify-center px-6 pt-20 pb-16 text-center max-w-5xl mx-auto">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-neon-cyan/20 bg-neon-cyan/5 mb-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
          <Zap className="w-3.5 h-3.5 text-neon-cyan" />
          <span className="text-sm text-neon-cyan/80">Invite-Only Multi-Chain Wallet</span>
        </div>

        <h1 className="text-5xl md:text-7xl lg:text-8xl font-bold tracking-tight mb-6 animate-in fade-in slide-in-from-bottom-6 duration-700 delay-100">
          <span className="text-white">Your Keys.</span>
          <br />
          <span className="gradient-text">Your Chains.</span>
          <br />
          <span className="text-white">Your Vault.</span>
        </h1>

        <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mb-12 leading-relaxed animate-in fade-in slide-in-from-bottom-6 duration-700 delay-200">
          The most secure multi-chain HD wallet. Generate, encrypt, and manage addresses across
          12 blockchains — all client-side. Zero server-side key exposure. Ever.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 mb-8 animate-in fade-in slide-in-from-bottom-6 duration-700 delay-300">
          {isAuthenticated ? (
            <>
              <Button
                size="lg"
                onClick={() => navigate("/dashboard")}
                className="bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold px-8 py-6 rounded-xl hover:opacity-90 transition-all duration-200 shadow-xl shadow-neon-cyan/20 text-base"
              >
                Open Wallet <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </>
          ) : (
            <>
              <Button
                size="lg"
                onClick={() => navigate("/login")}
                className="bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold px-8 py-6 rounded-xl hover:opacity-90 transition-all duration-200 shadow-xl shadow-neon-cyan/20 text-base"
              >
                Login <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
              <Button
                size="lg"
                onClick={() => navigate("/invite")}
                className="bg-neon-purple/10 border border-neon-purple/30 text-neon-purple hover:bg-neon-purple/20 font-semibold px-8 py-6 rounded-xl transition-all duration-200 text-base"
              >
                Request Invite <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </>
          )}
          <Button
            size="lg"
            variant="outline"
            onClick={() => document.getElementById("features")?.scrollIntoView({ behavior: "smooth" })}
            className="border-border/50 text-muted-foreground hover:text-foreground px-8 py-6 rounded-xl text-base"
          >
            Learn More <ChevronDown className="w-4 h-4 ml-2" />
          </Button>
        </div>

        {/* Animated chain orbit visual */}
        <div className="relative w-full max-w-lg h-48 mt-8 mb-4 animate-in fade-in duration-1000 delay-500">
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-neon-cyan/20 to-neon-purple/20 border border-neon-cyan/30 flex items-center justify-center shadow-xl shadow-neon-cyan/10">
              <Lock className="w-8 h-8 text-neon-cyan" />
            </div>
          </div>
          {/* Orbiting chain badges */}
          {CHAINS.slice(0, 8).map((chain, i) => {
            const angle = (i / 8) * 2 * Math.PI - Math.PI / 2;
            const rx = 160;
            const ry = 70;
            const x = Math.cos(angle) * rx;
            const y = Math.sin(angle) * ry;
            return (
              <div
                key={chain.symbol}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 transition-all duration-1000"
                style={{ transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))` }}
              >
                <div
                  className="px-2.5 py-1 rounded-md text-[11px] font-mono font-bold border backdrop-blur-sm"
                  style={{
                    borderColor: `${chain.color}40`,
                    backgroundColor: `${chain.color}15`,
                    color: chain.color,
                  }}
                >
                  {chain.symbol}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ═══════════ STATS SECTION ═══════════ */}
      <section className="relative z-10 py-16 border-y border-border/20">
        <div className="max-w-5xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {STATS.map((stat, i) => (
              <div key={i} className="text-center">
                <div className={`text-3xl md:text-4xl font-bold gradient-text transition-all duration-1000 ${animatedStats ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}>
                  {stat.value}
                </div>
                <p className="text-sm text-muted-foreground mt-1">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════ SUPPORTED CHAINS ═══════════ */}
      <section id="features" className="relative z-10 py-20">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              One Seed. <span className="gradient-text">Twelve Chains.</span>
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              Derive addresses across all major blockchains from a single BIP39 mnemonic. Full HD wallet support with industry-standard derivation paths.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {CHAINS.map((chain) => (
              <div
                key={chain.symbol}
                className="glass rounded-xl p-4 text-center hover:scale-105 transition-all duration-300 group cursor-default"
              >
                <div
                  className="w-10 h-10 rounded-full mx-auto mb-3 flex items-center justify-center text-sm font-bold border"
                  style={{
                    borderColor: `${chain.color}50`,
                    backgroundColor: `${chain.color}15`,
                    color: chain.color,
                  }}
                >
                  {chain.symbol.slice(0, 2)}
                </div>
                <p className="text-xs font-semibold text-foreground">{chain.symbol}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">{chain.name}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════ SECURITY SECTION ═══════════ */}
      <section id="security" className="relative z-10 py-20 bg-gradient-to-b from-transparent via-neon-cyan/[0.02] to-transparent">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              Security <span className="gradient-text">Without Compromise</span>
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              Built with a zero-trust architecture. Your cryptographic material never leaves your device.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {SECURITY_FEATURES.map((feature, i) => {
              const Icon = feature.icon;
              return (
                <div
                  key={i}
                  className="glass rounded-xl p-6 hover:border-neon-cyan/30 transition-all duration-300 group"
                >
                  <div className="flex items-start gap-4">
                    <div className={`w-10 h-10 rounded-lg border flex items-center justify-center flex-shrink-0 ${feature.iconBoxClass}`}>
                      <Icon className={`w-5 h-5 ${feature.iconClass}`} />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-foreground mb-2">{feature.title}</h3>
                      <p className="text-sm text-muted-foreground leading-relaxed">{feature.description}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══════════ HOW IT WORKS ═══════════ */}
      <section className="relative z-10 py-20">
        <div className="max-w-5xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              How It <span className="gradient-text">Works</span>
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              From invite to full multi-chain access in four simple steps.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div key={step.step} className="relative">
                  <div className="glass rounded-xl p-6 h-full">
                    <div className="text-3xl font-bold text-neon-cyan/20 mb-3">{step.step}</div>
                    <div className="w-8 h-8 rounded-lg bg-neon-cyan/10 border border-neon-cyan/20 flex items-center justify-center mb-3">
                      <Icon className="w-4 h-4 text-neon-cyan" />
                    </div>
                    <h3 className="text-sm font-semibold text-foreground mb-2">{step.title}</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">{step.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══════════ TRUST INDICATORS ═══════════ */}
      <section className="relative z-10 py-16 border-y border-border/20">
        <div className="max-w-5xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-neon-green/10 border border-neon-green/30 flex items-center justify-center flex-shrink-0">
                <CheckCircle className="w-6 h-6 text-neon-green" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Open Standards</p>
                <p className="text-xs text-muted-foreground">BIP39, BIP44, SLIP-0044 compliant</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-neon-cyan/10 border border-neon-cyan/30 flex items-center justify-center flex-shrink-0">
                <Eye className="w-6 h-6 text-neon-cyan" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Auditable Code</p>
                <p className="text-xs text-muted-foreground">Client-side crypto is fully inspectable</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-neon-purple/10 border border-neon-purple/30 flex items-center justify-center flex-shrink-0">
                <Shield className="w-6 h-6 text-neon-purple" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">KYC Verified</p>
                <p className="text-xs text-muted-foreground">Regulatory compliant user base</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════ FAQ SECTION ═══════════ */}
      <section id="faq" className="relative z-10 py-20">
        <div className="max-w-3xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              Frequently Asked <span className="gradient-text">Questions</span>
            </h2>
          </div>
          <div className="space-y-3">
            {FAQS.map((faq, i) => (
              <div
                key={i}
                className="glass rounded-xl overflow-hidden transition-all duration-300"
              >
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full flex items-center justify-between p-5 text-left"
                >
                  <span className="text-sm font-medium text-foreground pr-4">{faq.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-muted-foreground flex-shrink-0 transition-transform duration-300 ${
                      openFaq === i ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <div
                  className={`overflow-hidden transition-all duration-300 ${
                    openFaq === i ? "max-h-40 pb-5" : "max-h-0"
                  }`}
                >
                  <p className="text-sm text-muted-foreground px-5 leading-relaxed">{faq.a}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════ CTA SECTION ═══════════ */}
      <section className="relative z-10 py-20">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <div className="glass rounded-2xl p-12 border-neon-cyan/20">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              Ready to Secure Your <span className="gradient-text">Assets</span>?
            </h2>
            <p className="text-muted-foreground mb-8 max-w-lg mx-auto">
              Join the exclusive community of users who trust Nexor Wallet for multi-chain asset management with zero compromises on security.
            </p>
            <Button
              size="lg"
              onClick={() => navigate(isAuthenticated ? "/dashboard" : "/invite")}
              className="bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold px-10 py-6 rounded-xl hover:opacity-90 transition-all duration-200 shadow-xl shadow-neon-cyan/20 text-base"
            >
              {isAuthenticated ? "Go to Dashboard" : "Get Your Invite"} <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </div>
      </section>

      {/* ═══════════ FOOTER ═══════════ */}
      <footer className="relative z-10 border-t border-border/30 bg-[#070710]">
        <div className="max-w-7xl mx-auto px-6 py-16">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
            {/* Brand */}
            <div className="md:col-span-1">
              <div className="flex items-center gap-2 mb-4">
                <img src="/nexor-logo.png" alt="Nexor Wallet" className="w-8 h-8 rounded-lg object-contain" />
                <span className="text-lg font-bold gradient-text">Nexor Wallet</span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed mb-4">
                The most secure invite-only multi-chain HD wallet. Your keys never leave your browser.
              </p>
              <div className="flex items-center gap-3">
                <a href="https://twitter.com/nexorwallet" target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-neon-cyan transition-colors">
                  <Twitter className="w-4 h-4" />
                </a>
                <a href="https://github.com/nexorwallet" target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-neon-cyan transition-colors">
                  <Github className="w-4 h-4" />
                </a>
                <a href="mailto:hello@nexorwallet.io" className="text-muted-foreground hover:text-neon-cyan transition-colors">
                  <Mail className="w-4 h-4" />
                </a>
              </div>
            </div>

            {/* Product */}
            <div>
              <h4 className="text-sm font-semibold text-foreground mb-4">Product</h4>
              <ul className="space-y-2.5">
                <li><a href="#features" className="text-xs text-muted-foreground hover:text-neon-cyan transition-colors">Features</a></li>
                <li><a href="#security" className="text-xs text-muted-foreground hover:text-neon-cyan transition-colors">Security</a></li>
                <li><a href="/markets" className="text-xs text-muted-foreground hover:text-neon-cyan transition-colors">Markets</a></li>
                <li><a href="#faq" className="text-xs text-muted-foreground hover:text-neon-cyan transition-colors">FAQ</a></li>
              </ul>
            </div>

            {/* Legal */}
            <div>
              <h4 className="text-sm font-semibold text-foreground mb-4">Legal</h4>
              <ul className="space-y-2.5">
                <li><a href="/privacy" className="text-xs text-muted-foreground hover:text-neon-cyan transition-colors">Privacy Policy</a></li>
                <li><a href="/terms" className="text-xs text-muted-foreground hover:text-neon-cyan transition-colors">Terms of Service</a></li>
                <li><a href="/disclaimer" className="text-xs text-muted-foreground hover:text-neon-cyan transition-colors">Disclaimer</a></li>
                <li><a href="/cookies" className="text-xs text-muted-foreground hover:text-neon-cyan transition-colors">Cookie Policy</a></li>
              </ul>
            </div>

            {/* Support */}
            <div>
              <h4 className="text-sm font-semibold text-foreground mb-4">Support</h4>
              <ul className="space-y-2.5">
                <li><a href="#faq" className="text-xs text-muted-foreground hover:text-neon-cyan transition-colors">Help Center</a></li>
                <li><a href="mailto:support@nexorwallet.io" className="text-xs text-muted-foreground hover:text-neon-cyan transition-colors">Contact Us</a></li>
                <li><a href="mailto:status@nexorwallet.io" className="text-xs text-muted-foreground hover:text-neon-cyan transition-colors">Status Updates</a></li>
                <li><a href="mailto:security@nexorwallet.io" className="text-xs text-muted-foreground hover:text-neon-cyan transition-colors">Bug Bounty</a></li>
              </ul>
            </div>
          </div>

          {/* Bottom bar */}
          <div className="mt-12 pt-6 border-t border-border/20 flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-xs text-muted-foreground">
              &copy; {new Date().getFullYear()} Nexor Wallet. All rights reserved.
            </p>
            <p className="text-xs text-muted-foreground/60">
              Nexor Wallet is a non-custodial wallet. We do not hold or have access to your funds.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
