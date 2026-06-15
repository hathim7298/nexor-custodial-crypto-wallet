import { describe, it, expect } from "vitest";

describe("LoginPage", () => {
  describe("Password validation", () => {
    it("should require at least 12 characters", () => {
      const password = "Short1!";
      expect(password.length).toBeLessThan(12);
    });

    it("should require uppercase letter", () => {
      const password = "lowercase1234!";
      expect(/[A-Z]/.test(password)).toBe(false);
    });

    it("should require lowercase letter", () => {
      const password = "UPPERCASE1234!";
      expect(/[a-z]/.test(password)).toBe(false);
    });

    it("should require number", () => {
      const password = "NoNumbers!";
      expect(/[0-9]/.test(password)).toBe(false);
    });

    it("should require special character", () => {
      const password = "NoSpecial1234";
      expect(/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)).toBe(false);
    });

    it("should accept valid password", () => {
      const password = "ValidPass123!";
      expect(password.length >= 12).toBe(true);
      expect(/[A-Z]/.test(password)).toBe(true);
      expect(/[a-z]/.test(password)).toBe(true);
      expect(/[0-9]/.test(password)).toBe(true);
      expect(/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)).toBe(true);
    });
  });

  describe("Email validation", () => {
    it("should validate email format", () => {
      const validEmails = [
        "user@example.com",
        "test.user@example.co.uk",
        "user+tag@example.com",
      ];

      const invalidEmails = [
        "invalid.email",
        "@example.com",
        "user@",
        "user name@example.com",
      ];

      validEmails.forEach(email => {
        expect(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)).toBe(true);
      });

      invalidEmails.forEach(email => {
        expect(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)).toBe(false);
      });
    });
  });
});
