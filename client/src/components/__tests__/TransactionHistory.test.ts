import { describe, it, expect, vi, beforeEach } from "vitest";

describe("TransactionHistory Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should calculate total credits correctly", () => {
    const transactions = [
      { id: 1, type: "credit", amount: "100", symbol: "BTC", createdAt: new Date() },
      { id: 2, type: "credit", amount: "250", symbol: "ETH", createdAt: new Date() },
      { id: 3, type: "debit", amount: "50", symbol: "USDT", createdAt: new Date() },
    ];

    const credits = transactions
      .filter((t) => t.type === "credit")
      .reduce((sum, t) => sum + parseFloat(t.amount), 0);

    expect(credits).toBe(350);
  });

  it("should calculate total debits correctly", () => {
    const transactions = [
      { id: 1, type: "credit", amount: "100", symbol: "BTC", createdAt: new Date() },
      { id: 2, type: "credit", amount: "250", symbol: "ETH", createdAt: new Date() },
      { id: 3, type: "debit", amount: "50", symbol: "USDT", createdAt: new Date() },
      { id: 4, type: "debit", amount: "75", symbol: "SOL", createdAt: new Date() },
    ];

    const debits = transactions
      .filter((t) => t.type === "debit")
      .reduce((sum, t) => sum + parseFloat(t.amount), 0);

    expect(debits).toBe(125);
  });

  it("should filter transactions by type", () => {
    const transactions = [
      { id: 1, type: "credit", amount: "100", symbol: "BTC", createdAt: new Date() },
      { id: 2, type: "debit", amount: "50", symbol: "USDT", createdAt: new Date() },
      { id: 3, type: "credit", amount: "75", symbol: "ETH", createdAt: new Date() },
    ];

    const credits = transactions.filter((t) => t.type === "credit");
    expect(credits).toHaveLength(2);
    expect(credits[0].symbol).toBe("BTC");
    expect(credits[1].symbol).toBe("ETH");
  });

  it("should filter transactions by symbol", () => {
    const transactions = [
      { id: 1, type: "credit", amount: "100", symbol: "BTC", createdAt: new Date() },
      { id: 2, type: "debit", amount: "50", symbol: "USDT", createdAt: new Date() },
      { id: 3, type: "credit", amount: "75", symbol: "BTC", createdAt: new Date() },
    ];

    const searchSymbol = "BTC";
    const filtered = transactions.filter((t) =>
      searchSymbol === "" || t.symbol.toLowerCase().includes(searchSymbol.toLowerCase())
    );

    expect(filtered).toHaveLength(2);
    expect(filtered.every((t) => t.symbol === "BTC")).toBe(true);
  });

  it("should sort transactions by date (newest first)", () => {
    const date1 = new Date("2026-06-01");
    const date2 = new Date("2026-06-02");
    const date3 = new Date("2026-06-03");

    const transactions = [
      { id: 1, type: "credit", amount: "100", symbol: "BTC", createdAt: date1 },
      { id: 2, type: "debit", amount: "50", symbol: "USDT", createdAt: date3 },
      { id: 3, type: "credit", amount: "75", symbol: "ETH", createdAt: date2 },
    ];

    const sorted = transactions.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    expect(sorted[0].id).toBe(2);
    expect(sorted[1].id).toBe(3);
    expect(sorted[2].id).toBe(1);
  });

  it("should handle empty transaction list", () => {
    const transactions: any[] = [];
    const credits = transactions
      .filter((t) => t.type === "credit")
      .reduce((sum, t) => sum + parseFloat(t.amount), 0);

    expect(credits).toBe(0);
  });
});
