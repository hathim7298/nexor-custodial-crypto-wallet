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

function createUserContext(): TrpcContext {
  const user: AuthenticatedUser = {
    id: 2,
    openId: "regular-user",
    email: "user@example.com",
    name: "Regular User",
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

describe("admin.addBalance", () => {
  it("rejects non-admin users", async () => {
    const ctx = createUserContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.admin.addBalance({
        userId: 2,
        chainId: "eth",
        symbol: "ETH",
        amount: "1.5",
      })
    ).rejects.toThrow(/admin/i);
  });

  it("rejects invalid amount (zero)", async () => {
    const ctx = createAdminContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.admin.addBalance({
        userId: 2,
        chainId: "eth",
        symbol: "ETH",
        amount: "0",
      })
    ).rejects.toThrow();
  });

  it("rejects negative amount", async () => {
    const ctx = createAdminContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.admin.addBalance({
        userId: 2,
        chainId: "eth",
        symbol: "ETH",
        amount: "-5",
      })
    ).rejects.toThrow();
  });
});

describe("admin.debitBalance", () => {
  it("rejects non-admin users", async () => {
    const ctx = createUserContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.admin.debitBalance({
        userId: 2,
        chainId: "eth",
        symbol: "ETH",
        amount: "1",
      })
    ).rejects.toThrow(/admin/i);
  });

  it("rejects invalid amount (zero)", async () => {
    const ctx = createAdminContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.admin.debitBalance({
        userId: 2,
        chainId: "eth",
        symbol: "ETH",
        amount: "0",
      })
    ).rejects.toThrow();
  });
});

describe("market.topCoins", () => {
  it("is accessible publicly (no auth required)", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    // Should not throw - returns array (possibly empty if API unreachable)
    const result = await caller.market.topCoins();
    expect(Array.isArray(result)).toBe(true);
  });
});

describe("market.coinHistory", () => {
  it("is accessible publicly with valid input", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.market.coinHistory({ coinId: "bitcoin", days: 7 });
    expect(result).toHaveProperty("prices");
    expect(result).toHaveProperty("market_caps");
    expect(result).toHaveProperty("total_volumes");
  });
});

describe("balance.myBalances", () => {
  it("requires authentication", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    await expect(caller.balance.myBalances()).rejects.toThrow();
  });
});
