export interface ChainConfig {
  id: string;
  name: string;
  symbol: string;
  derivationPath: string;
  rpc: string;
  explorer: string;
  type: "evm" | "bitcoin" | "solana" | "cosmos" | "tron";
  color: string;
  icon: string;
}

export const CHAIN_REGISTRY: ChainConfig[] = [
  {
    id: "btc",
    name: "Bitcoin",
    symbol: "BTC",
    derivationPath: "m/84'/0'/0'/0/0",
    rpc: "https://blockstream.info/api",
    explorer: "https://blockstream.info/tx/",
    type: "bitcoin",
    color: "#f7931a",
    icon: "₿",
  },
  {
    id: "eth",
    name: "Ethereum",
    symbol: "ETH",
    derivationPath: "m/44'/60'/0'/0/0",
    rpc: "https://eth.llamarpc.com",
    explorer: "https://etherscan.io/tx/",
    type: "evm",
    color: "#627eea",
    icon: "Ξ",
  },
  {
    id: "bnb",
    name: "BNB Smart Chain",
    symbol: "BNB",
    derivationPath: "m/44'/60'/0'/0/0",
    rpc: "https://bsc-dataseed.binance.org",
    explorer: "https://bscscan.com/tx/",
    type: "evm",
    color: "#f3ba2f",
    icon: "◆",
  },
  {
    id: "matic",
    name: "Polygon",
    symbol: "MATIC",
    derivationPath: "m/44'/60'/0'/0/0",
    rpc: "https://polygon-rpc.com",
    explorer: "https://polygonscan.com/tx/",
    type: "evm",
    color: "#8247e5",
    icon: "⬡",
  },
  {
    id: "avax",
    name: "Avalanche",
    symbol: "AVAX",
    derivationPath: "m/44'/60'/0'/0/0",
    rpc: "https://api.avax.network/ext/bc/C/rpc",
    explorer: "https://snowtrace.io/tx/",
    type: "evm",
    color: "#e84142",
    icon: "▲",
  },
  {
    id: "arb",
    name: "Arbitrum",
    symbol: "ARB",
    derivationPath: "m/44'/60'/0'/0/0",
    rpc: "https://arb1.arbitrum.io/rpc",
    explorer: "https://arbiscan.io/tx/",
    type: "evm",
    color: "#28a0f0",
    icon: "◈",
  },
  {
    id: "op",
    name: "Optimism",
    symbol: "OP",
    derivationPath: "m/44'/60'/0'/0/0",
    rpc: "https://mainnet.optimism.io",
    explorer: "https://optimistic.etherscan.io/tx/",
    type: "evm",
    color: "#ff0420",
    icon: "⊕",
  },
  {
    id: "base",
    name: "Base",
    symbol: "BASE",
    derivationPath: "m/44'/60'/0'/0/0",
    rpc: "https://mainnet.base.org",
    explorer: "https://basescan.org/tx/",
    type: "evm",
    color: "#0052ff",
    icon: "◉",
  },
  {
    id: "sol",
    name: "Solana",
    symbol: "SOL",
    derivationPath: "m/44'/501'/0'/0'",
    rpc: "https://api.mainnet-beta.solana.com",
    explorer: "https://solscan.io/tx/",
    type: "solana",
    color: "#14f195",
    icon: "◎",
  },
  {
    id: "atom",
    name: "Cosmos",
    symbol: "ATOM",
    derivationPath: "m/44'/118'/0'/0/0",
    rpc: "https://cosmos-rpc.polkachu.com",
    explorer: "https://www.mintscan.io/cosmos/tx/",
    type: "cosmos",
    color: "#2e3148",
    icon: "⚛",
  },
  {
    id: "ltc",
    name: "Litecoin",
    symbol: "LTC",
    derivationPath: "m/84'/2'/0'/0/0",
    rpc: "https://litecoinspace.org/api",
    explorer: "https://litecoinspace.org/tx/",
    type: "bitcoin",
    color: "#bfbbbb",
    icon: "Ł",
  },
  {
    id: "trx",
    name: "TRON",
    symbol: "TRX",
    derivationPath: "m/44'/195'/0'/0/0",
    rpc: "https://api.trongrid.io",
    explorer: "https://tronscan.org/#/transaction/",
    type: "tron",
    color: "#ff0013",
    icon: "◆",
  },
];

export function getChainById(id: string): ChainConfig | undefined {
  return CHAIN_REGISTRY.find(c => c.id === id);
}
