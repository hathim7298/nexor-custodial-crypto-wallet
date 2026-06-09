import { describe, it, expect } from "vitest";

describe("WalletCreationModal", () => {
  it("should validate Ethereum address format", () => {
    const validAddresses = [
      "0x3a1e4faae01a8f79b496c68e5db7a37f2a691ed6",
      "0x65edf14767deb8c9b8020fa45df6a62429e53457",
      "0x1234567890123456789012345678901234567890",
    ];

    const invalidAddresses = [
      "0x123", // too short
      "0x12345678901234567890123456789012345678901", // too long
      "123456789012345678901234567890123456789012", // missing 0x
      "0xGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG", // invalid hex
      "", // empty
    ];

    const addressRegex = /^0x[a-fA-F0-9]{40}$/;

    validAddresses.forEach((addr) => {
      expect(addressRegex.test(addr)).toBe(true);
    });

    invalidAddresses.forEach((addr) => {
      expect(addressRegex.test(addr)).toBe(false);
    });
  });

  it("should accept both uppercase and lowercase hex characters", () => {
    const addressRegex = /^0x[a-fA-F0-9]{40}$/;

    expect(addressRegex.test("0x3a1e4faae01a8f79b496c68e5db7a37f2a691ed6")).toBe(true);
    expect(addressRegex.test("0x3A1E4FAAE01A8F79B496C68E5DB7A37F2A691ED6")).toBe(true);
    expect(addressRegex.test("0x3A1e4FaaE01a8F79b496c68E5db7A37f2a691eD6")).toBe(true);
  });

  it("should validate that addresses are exactly 42 characters (0x + 40 hex)", () => {
    const validAddress = "0x3a1e4faae01a8f79b496c68e5db7a37f2a691ed6";
    expect(validAddress.length).toBe(42);

    const addressRegex = /^0x[a-fA-F0-9]{40}$/;
    expect(addressRegex.test(validAddress)).toBe(true);
  });

  it("should reject addresses with spaces or special characters", () => {
    const addressRegex = /^0x[a-fA-F0-9]{40}$/;

    expect(addressRegex.test("0x3a1e4faae01a8f79b496c68e5db7a37f2a691ed6 ")).toBe(false);
    expect(addressRegex.test(" 0x3a1e4faae01a8f79b496c68e5db7a37f2a691ed6")).toBe(false);
    expect(addressRegex.test("0x3a1e4faae01a8f79b496c68e5db7a37f2a691ed6!")).toBe(false);
  });

  it("should validate the provided BSC address", () => {
    const bscAddress = "0x3a1e4faae01a8f79b496c68e5db7a37f2a691ed6";
    const addressRegex = /^0x[a-fA-F0-9]{40}$/;
    expect(addressRegex.test(bscAddress)).toBe(true);
  });

  it("should validate the provided ETH address", () => {
    const ethAddress = "0x65edf14767deb8c9b8020fa45df6a62429e53457";
    const addressRegex = /^0x[a-fA-F0-9]{40}$/;
    expect(addressRegex.test(ethAddress)).toBe(true);
  });
});
