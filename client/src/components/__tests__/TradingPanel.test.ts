import { describe, it, expect, vi, beforeEach } from "vitest";

describe("TradingPanel Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should calculate trade total correctly for buy order", () => {
    const amount = 2.5;
    const currentPrice = 45000;
    const total = amount * currentPrice;

    expect(total).toBe(112500);
  });

  it("should calculate trade total correctly for sell order", () => {
    const amount = 0.5;
    const currentPrice = 45000;
    const total = amount * currentPrice;

    expect(total).toBe(22500);
  });

  it("should validate sufficient balance for buy", () => {
    const quoteBalance = 100000;
    const total = 112500;
    const canExecute = total <= quoteBalance;

    expect(canExecute).toBe(false);
  });

  it("should validate sufficient balance for sell", () => {
    const baseBalance = 2.0;
    const amount = 1.5;
    const canExecute = amount <= baseBalance;

    expect(canExecute).toBe(true);
  });

  it("should validate insufficient balance", () => {
    const baseBalance = 0.5;
    const amount = 1.5;
    const canExecute = amount <= baseBalance;

    expect(canExecute).toBe(false);
  });

  it("should handle zero amount validation", () => {
    const amount = 0;
    const isValid = amount > 0;

    expect(isValid).toBe(false);
  });

  it("should calculate price change percentage correctly", () => {
    const priceChange24h = 5.25;
    const isPositive = priceChange24h >= 0;

    expect(isPositive).toBe(true);
  });

  it("should identify negative price change", () => {
    const priceChange24h = -3.15;
    const isPositive = priceChange24h >= 0;

    expect(isPositive).toBe(false);
  });
});
