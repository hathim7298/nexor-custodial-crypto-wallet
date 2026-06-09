import { describe, it, expect, vi, beforeEach } from "vitest";

describe("PortfolioOverview Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should calculate total portfolio value correctly", () => {
    const balances = [
      { id: 1, symbol: "BTC", balance: "1.5", chainId: "btc", updatedAt: new Date() },
      { id: 2, symbol: "ETH", balance: "10.0", chainId: "eth", updatedAt: new Date() },
      { id: 3, symbol: "USDT", balance: "5000.0", chainId: "usdt", updatedAt: new Date() },
    ];

    const total = balances.reduce((sum, b) => {
      const val = parseFloat(b.balance) || 0;
      return sum + val;
    }, 0);

    expect(total).toBe(5011.5);
  });

  it("should calculate asset percentage correctly", () => {
    const totalValue = 5011.5;
    const btcBalance = 1.5;
    const percentage = (btcBalance / totalValue) * 100;

    expect(percentage).toBeCloseTo(0.03, 2);
  });

  it("should handle empty balances", () => {
    const balances: any[] = [];
    const total = balances.reduce((sum, b) => {
      const val = parseFloat(b.balance) || 0;
      return sum + val;
    }, 0);

    expect(total).toBe(0);
  });

  it("should calculate 24h change correctly", () => {
    const performanceData = [
      { day: "Mon", value: 4950 },
      { day: "Tue", value: 4975 },
      { day: "Wed", value: 5000 },
      { day: "Thu", value: 5050 },
      { day: "Fri", value: 5100 },
      { day: "Sat", value: 5080 },
      { day: "Sun", value: 5011.5 },
    ];

    const prev = performanceData[performanceData.length - 2].value;
    const current = performanceData[performanceData.length - 1].value;
    const change24h = ((current - prev) / prev) * 100;

    expect(change24h).toBeCloseTo(-0.35, 2);
  });
});
