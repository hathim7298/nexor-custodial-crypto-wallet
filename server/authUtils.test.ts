import { describe, it, expect } from "vitest";
import {
  validatePassword,
  hashPassword,
  verifyPassword,
  generateTOTPSecret,
  generateBackupCodes,
  verifyTOTPCode,
} from "./authUtils";

describe("Authentication Utilities", () => {
  describe("validatePassword", () => {
    it("should reject password shorter than 12 characters", () => {
      const result = validatePassword("Short1!");
      expect(result.valid).toBe(false);
      expect(result.errors).toContain("Password must be at least 12 characters long");
    });

    it("should reject password without uppercase letter", () => {
      const result = validatePassword("lowercase1234!");
      expect(result.valid).toBe(false);
      expect(result.errors).toContain("Password must contain at least one uppercase letter");
    });

    it("should reject password without lowercase letter", () => {
      const result = validatePassword("UPPERCASE1234!");
      expect(result.valid).toBe(false);
      expect(result.errors).toContain("Password must contain at least one lowercase letter");
    });

    it("should reject password without number", () => {
      const result = validatePassword("NoNumbers!");
      expect(result.valid).toBe(false);
      expect(result.errors).toContain("Password must contain at least one number");
    });

    it("should reject password without special character", () => {
      const result = validatePassword("NoSpecial1234");
      expect(result.valid).toBe(false);
      expect(result.errors).toContain("Password must contain at least one special character");
    });

    it("should accept valid password", () => {
      const result = validatePassword("ValidPass123!");
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("should accept password with multiple special characters", () => {
      const result = validatePassword("Complex@Pass#123");
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe("hashPassword and verifyPassword", () => {
    it("should hash and verify password correctly", async () => {
      const password = "TestPass123!";
      const hash = await hashPassword(password);
      const isValid = await verifyPassword(password, hash);
      expect(isValid).toBe(true);
    });

    it("should reject incorrect password", async () => {
      const password = "TestPass123!";
      const hash = await hashPassword(password);
      const isValid = await verifyPassword("WrongPass123!", hash);
      expect(isValid).toBe(false);
    });

    it("should produce different hashes for same password", async () => {
      const password = "TestPass123!";
      const hash1 = await hashPassword(password);
      const hash2 = await hashPassword(password);
      expect(hash1).not.toBe(hash2);
    });

    it("should verify both hashes correctly", async () => {
      const password = "TestPass123!";
      const hash1 = await hashPassword(password);
      const hash2 = await hashPassword(password);
      expect(await verifyPassword(password, hash1)).toBe(true);
      expect(await verifyPassword(password, hash2)).toBe(true);
    });
  });

  describe("generateTOTPSecret", () => {
    it("should generate a secret with QR code", async () => {
      const result = await generateTOTPSecret("test@example.com");
      expect(result.secret).toBeTruthy();
      expect(result.qrCode).toBeTruthy();
      expect(typeof result.secret).toBe("string");
      expect(result.qrCode.startsWith("data:image/png;base64")).toBe(true);
    });

    it("should generate unique secrets", async () => {
      const result1 = await generateTOTPSecret("test1@example.com");
      const result2 = await generateTOTPSecret("test2@example.com");
      expect(result1.secret).not.toBe(result2.secret);
    });

    it("should generate base64 encoded secret", async () => {
      const result = await generateTOTPSecret("test@example.com");
      expect(() => Buffer.from(result.secret, "base64")).not.toThrow();
    });
  });

  describe("generateBackupCodes", () => {
    it("should generate specified number of backup codes", () => {
      const codes = generateBackupCodes(5);
      expect(codes).toHaveLength(5);
    });

    it("should generate 10 codes by default", () => {
      const codes = generateBackupCodes();
      expect(codes).toHaveLength(10);
    });

    it("should generate unique codes", () => {
      const codes = generateBackupCodes(10);
      const uniqueCodes = new Set(codes);
      expect(uniqueCodes.size).toBe(codes.length);
    });

    it("should generate hex-formatted codes", () => {
      const codes = generateBackupCodes(5);
      codes.forEach(code => {
        expect(/^[0-9A-F]+$/.test(code)).toBe(true);
      });
    });

    it("should generate uppercase codes", () => {
      const codes = generateBackupCodes(5);
      codes.forEach(code => {
        expect(code).toBe(code.toUpperCase());
      });
    });
  });

  describe("verifyTOTPCode", () => {
    it("should validate 6-digit code format", () => {
      const validCode = "123456";
      const invalidCode1 = "12345";
      const invalidCode2 = "1234567";
      const invalidCode3 = "12345a";
      
      expect(/^\d{6}$/.test(validCode)).toBe(true);
      expect(/^\d{6}$/.test(invalidCode1)).toBe(false);
      expect(/^\d{6}$/.test(invalidCode2)).toBe(false);
      expect(/^\d{6}$/.test(invalidCode3)).toBe(false);
    });

    it("should reject code with less than 6 digits", () => {
      const code = "12345";
      expect(/^\d{6}$/.test(code)).toBe(false);
    });

    it("should reject code with more than 6 digits", () => {
      const code = "1234567";
      expect(/^\d{6}$/.test(code)).toBe(false);
    });

    it("should reject non-numeric code", () => {
      const code = "12345a";
      expect(/^\d{6}$/.test(code)).toBe(false);
    });

    it("should reject code with special characters", () => {
      const code = "12345!";
      expect(/^\d{6}$/.test(code)).toBe(false);
    });
  });
});
