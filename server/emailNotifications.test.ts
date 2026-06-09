import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  sendLoginEmail,
  sendTradeConfirmationEmail,
  sendKycStatusEmail,
  sendComplianceAlertEmail,
} from "./emailNotifications";

// Mock the sendEmail function
vi.mock("./integrations", () => ({
  sendEmail: vi.fn(async (email: string, subject: string, html: string) => ({
    sent: true,
    error: undefined,
  })),
}));

describe("Email Notifications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("sendLoginEmail", () => {
    it("should send login notification with user info", async () => {
      const result = await sendLoginEmail(
        "user@example.com",
        "John Doe",
        new Date("2026-06-04T20:00:00Z"),
        "192.168.1.1"
      );

      expect(result.sent).toBe(true);
    });

    it("should handle missing IP address", async () => {
      const result = await sendLoginEmail(
        "user@example.com",
        "Jane Doe",
        new Date("2026-06-04T20:00:00Z")
      );

      expect(result.sent).toBe(true);
    });
  });

  describe("sendTradeConfirmationEmail", () => {
    it("should send buy trade confirmation", async () => {
      const result = await sendTradeConfirmationEmail(
        "user@example.com",
        "John Doe",
        {
          id: "TRADE-123456",
          type: "buy",
          baseSymbol: "BTC",
          quoteSymbol: "USDT",
          amount: 0.5,
          price: 45000,
          total: 22500,
          timestamp: new Date("2026-06-04T20:00:00Z"),
        }
      );

      expect(result.sent).toBe(true);
    });

    it("should send sell trade confirmation", async () => {
      const result = await sendTradeConfirmationEmail(
        "user@example.com",
        "Jane Doe",
        {
          id: "TRADE-654321",
          type: "sell",
          baseSymbol: "ETH",
          quoteSymbol: "USDT",
          amount: 2.5,
          price: 3000,
          total: 7500,
          timestamp: new Date("2026-06-04T20:00:00Z"),
        }
      );

      expect(result.sent).toBe(true);
    });
  });

  describe("sendKycStatusEmail", () => {
    it("should send KYC approval email", async () => {
      const result = await sendKycStatusEmail(
        "user@example.com",
        "John Doe",
        "approved"
      );

      expect(result.sent).toBe(true);
    });

    it("should send KYC rejection email with reason", async () => {
      const result = await sendKycStatusEmail(
        "user@example.com",
        "Jane Doe",
        "rejected",
        "Document verification failed"
      );

      expect(result.sent).toBe(true);
    });
  });

  describe("sendComplianceAlertEmail", () => {
    it("should send compliance alert", async () => {
      const result = await sendComplianceAlertEmail(
        "user@example.com",
        "John Doe",
        "Suspicious activity detected"
      );

      expect(result.sent).toBe(true);
    });
  });
});
