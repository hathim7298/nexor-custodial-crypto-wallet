import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAdminContext(): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "admin-user",
    email: "admin@example.com",
    name: "Admin User",
    loginMethod: "manus",
    role: "admin",
    kycStatus: "none",
    taxStatus: "pending",
    taxAmount: null,
    taxCustodialAddress: null,
    taxHash: null,
    complianceStatus: "cleared",
    createdAt: new Date(),
  };
  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as unknown as TrpcContext["res"],
  };
}

function createUserContext(id = 2): TrpcContext {
  const user: AuthenticatedUser = {
    id,
    openId: `user-${id}`,
    email: `user${id}@example.com`,
    name: `User ${id}`,
    loginMethod: "manus",
    role: "user",
    kycStatus: "none",
    taxStatus: "pending",
    taxAmount: null,
    taxCustodialAddress: null,
    taxHash: null,
    complianceStatus: "cleared",
    createdAt: new Date(),
  };
  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as unknown as TrpcContext["res"],
  };
}

function createPublicContext(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as unknown as TrpcContext["res"],
  };
}

describe("kyc.getStatus", () => {
  it("requires authentication", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.kyc.getStatus()).rejects.toThrow();
  });

  it("returns status for authenticated user", async () => {
    const ctx = createUserContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.kyc.getStatus();
    expect(result).toHaveProperty("kycStatus");
    expect(result).toHaveProperty("submission");
  });
});

describe("kyc.submit", () => {
  it("requires authentication", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.kyc.submit({
        fullName: "Test User",
        dateOfBirth: "1990-01-01",
        country: "United States",
        idType: "passport",
        idNumber: "AB123456",
      })
    ).rejects.toThrow();
  });

  it("validates date format", async () => {
    const ctx = createUserContext();
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.kyc.submit({
        fullName: "Test User",
        dateOfBirth: "invalid-date",
        country: "United States",
        idType: "passport",
        idNumber: "AB123456",
      })
    ).rejects.toThrow();
  });

  it("validates ID type enum", async () => {
    const ctx = createUserContext();
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.kyc.submit({
        fullName: "Test User",
        dateOfBirth: "1990-01-01",
        country: "United States",
        idType: "invalid_type" as any,
        idNumber: "AB123456",
      })
    ).rejects.toThrow();
  });
});

describe("admin.listKyc", () => {
  it("rejects non-admin users", async () => {
    const ctx = createUserContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.admin.listKyc()).rejects.toThrow(/admin/i);
  });

  it("returns array for admin", async () => {
    const ctx = createAdminContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.admin.listKyc();
    expect(Array.isArray(result)).toBe(true);
  });
});

describe("admin.approveKyc", () => {
  it("rejects non-admin users", async () => {
    const ctx = createUserContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.admin.approveKyc({ submissionId: 1 })).rejects.toThrow(/admin/i);
  });
});

describe("admin.rejectKyc", () => {
  it("rejects non-admin users", async () => {
    const ctx = createUserContext();
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.admin.rejectKyc({ submissionId: 1, reason: "Invalid ID" })
    ).rejects.toThrow(/admin/i);
  });
});

describe("trading.execute", () => {
  it("requires authentication", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.trading.execute({
        side: "buy",
        baseCoin: "BTC",
        quoteCoin: "USDT",
        amount: "0.1",
        price: "50000",
      })
    ).rejects.toThrow();
  });

  it("requires KYC approval before trading", async () => {
    const ctx = createUserContext(999); // User without KYC
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.trading.execute({
        side: "buy",
        baseCoin: "BTC",
        quoteCoin: "USDT",
        amount: "0.1",
        price: "50000",
      })
    ).rejects.toThrow(/KYC/i);
  });

  it("validates amount is positive", async () => {
    const ctx = createUserContext();
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.trading.execute({
        side: "buy",
        baseCoin: "BTC",
        quoteCoin: "USDT",
        amount: "0",
        price: "50000",
      })
    ).rejects.toThrow();
  });
});

describe("trading.history", () => {
  it("requires authentication", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.trading.history()).rejects.toThrow();
  });

  it("returns array for authenticated user", async () => {
    const ctx = createUserContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.trading.history();
    expect(Array.isArray(result)).toBe(true);
  });
});
