import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// Mock the PostgreSQL layer — invite codes and compliance live in Postgres
vi.mock("./pgDb", () => ({
  createInviteCode: vi.fn().mockResolvedValue({}),
  validateInviteCode: vi.fn(),
  consumeInviteCode: vi.fn().mockResolvedValue(undefined),
  deactivateInviteCode: vi.fn().mockResolvedValue(undefined),
  getAllInviteCodes: vi.fn().mockResolvedValue([]),
  getInviteCodeByCode: vi.fn(),
  // Self-service procedures resolve the caller's PG user id via ensurePgUser.
  ensurePgUser: vi.fn().mockResolvedValue({ id: 2, email: "user@test.com", name: "User" }),
  getUserComplianceStatus: vi.fn(),
  submitTaxHash: vi.fn(),
  isUserBlocked: vi.fn(),
}));

vi.mock("./integrations", () => ({
  getIntegrationStatus: vi.fn().mockReturnValue({
    circle: false,
    sendgrid: false,
    coinmarketcap: false,
    etherscan: false,
  }),
  lookupEthTransaction: vi.fn().mockResolvedValue({ available: false, error: "No API key" }),
  getUSDCPrice: vi.fn().mockResolvedValue({ available: false, error: "No API key" }),
}));

const { validateInviteCode, submitTaxHash, isUserBlocked, getUserComplianceStatus } = await import("./pgDb");

function createAdminContext(): TrpcContext {
  return {
    user: {
      id: 1,
      openId: "admin-user",
      email: "admin@test.com",
      name: "Admin",
      loginMethod: "manus",
      role: "admin",
      kycStatus: "none",
      taxStatus: "pending",
      taxAmount: null,
      taxCustodialAddress: null,
      taxHash: null,
      complianceStatus: "cleared",
      createdAt: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

function createUserContext(): TrpcContext {
  return {
    user: {
      id: 2,
      openId: "regular-user",
      email: "user@test.com",
      name: "User",
      loginMethod: "manus",
      role: "user",
      kycStatus: "none",
      taxStatus: "pending",
      taxAmount: null,
      taxCustodialAddress: null,
      taxHash: null,
      complianceStatus: "cleared",
      createdAt: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

function createPublicContext(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

describe("Invite System", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("invite.check returns valid for a good code", async () => {
    (validateInviteCode as any).mockResolvedValue({ valid: true });
    const caller = appRouter.createCaller(createPublicContext());
    const result = await caller.invite.check({ code: "VALID123" });
    expect(result).toEqual({ valid: true });
  });

  it("invite.check returns invalid for expired code", async () => {
    (validateInviteCode as any).mockResolvedValue({ valid: false, reason: "Code has expired" });
    const caller = appRouter.createCaller(createPublicContext());
    const result = await caller.invite.check({ code: "EXPIRED" });
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("Code has expired");
  });

  it("invite.validate throws for invalid code", async () => {
    (validateInviteCode as any).mockResolvedValue({ valid: false, reason: "Code not found" });
    const caller = appRouter.createCaller(createPublicContext());
    await expect(caller.invite.validate({ code: "INVALID" })).rejects.toThrow();
  });

  it("admin.createInvite generates a code (admin only)", async () => {
    const caller = appRouter.createCaller(createAdminContext());
    const result = await caller.admin.createInvite({ uses: 5, label: "Test" });
    expect(result.code).toBeDefined();
    expect(result.code.length).toBeGreaterThan(0);
    expect(result.uses).toBe(5);
    expect(result.label).toBe("Test");
  });

  it("admin.createInvite rejects non-admin users", async () => {
    const caller = appRouter.createCaller(createUserContext());
    await expect(caller.admin.createInvite({ uses: 1 })).rejects.toThrow("Admin access required");
  });

  it("admin.listInvites works for admins", async () => {
    const caller = appRouter.createCaller(createAdminContext());
    const result = await caller.admin.listInvites();
    expect(Array.isArray(result)).toBe(true);
  });
});

describe("Tax Compliance", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("compliance.getStatus returns user compliance data", async () => {
    (getUserComplianceStatus as any).mockResolvedValue({
      taxStatus: "pending",
      taxAmount: "500 USDC",
      taxCustodialAddress: "0xabc...",
      taxHash: null,
      complianceStatus: "blocked",
    });
    const caller = appRouter.createCaller(createUserContext());
    const result = await caller.compliance.getStatus();
    expect(result.taxStatus).toBe("pending");
    expect(result.complianceStatus).toBe("blocked");
  });

  it("compliance.submitHash succeeds with valid hash", async () => {
    (submitTaxHash as any).mockResolvedValue({ success: true });
    const caller = appRouter.createCaller(createUserContext());
    const result = await caller.compliance.submitHash({
      hash: "0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef",
    });
    expect(result.success).toBe(true);
  });

  it("compliance.submitHash rejects invalid hash format", async () => {
    const caller = appRouter.createCaller(createUserContext());
    await expect(
      caller.compliance.submitHash({ hash: "invalid-hash" })
    ).rejects.toThrow();
  });

  it("compliance.submitHash returns 409 on resubmission", async () => {
    (submitTaxHash as any).mockResolvedValue({ success: false, error: "Hash already submitted. Cannot resubmit.", code: 409 });
    const caller = appRouter.createCaller(createUserContext());
    await expect(
      caller.compliance.submitHash({
        hash: "0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef",
      })
    ).rejects.toThrow("Hash already submitted");
  });

  it("compliance.withdraw returns 403 for blocked users", async () => {
    (isUserBlocked as any).mockResolvedValue(true);
    const caller = appRouter.createCaller(createUserContext());
    await expect(caller.compliance.withdraw()).rejects.toThrow("COMPLIANCE_BLOCKED");
  });

  it("compliance.withdraw succeeds for non-blocked users", async () => {
    (isUserBlocked as any).mockResolvedValue(false);
    const caller = appRouter.createCaller(createUserContext());
    const result = await caller.compliance.withdraw();
    expect(result.success).toBe(true);
  });
});

describe("Integrations", () => {
  it("integrations.status returns availability flags", async () => {
    const caller = appRouter.createCaller(createUserContext());
    const result = await caller.integrations.status();
    expect(result).toHaveProperty("circle");
    expect(result).toHaveProperty("sendgrid");
    expect(result).toHaveProperty("coinmarketcap");
    expect(result).toHaveProperty("etherscan");
  });
});
