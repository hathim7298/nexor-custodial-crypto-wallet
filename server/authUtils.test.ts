import { describe, it, expect } from "vitest";
import {
  validatePassword,
  hashPassword,
  verifyPassword,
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
});
