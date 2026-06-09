import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function createAdminContext(): TrpcContext {
  return {
    user: {
      id: 1,
      openId: "admin-user",
      email: "admin@example.com",
      name: "Admin",
      loginMethod: "manus",
      role: "admin",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as unknown as TrpcContext["res"],
  };
}

function createUserContext(): TrpcContext {
  return {
    user: {
      id: 2,
      openId: "regular-user",
      email: "user@example.com",
      name: "User",
      loginMethod: "manus",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as unknown as TrpcContext["res"],
  };
}

function createUnauthContext(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as unknown as TrpcContext["res"],
  };
}

describe("notifications", () => {
  describe("notifications.list", () => {
    it("requires authentication", async () => {
      const caller = appRouter.createCaller(createUnauthContext());
      await expect(caller.notifications.list()).rejects.toThrow();
    });

    it("returns notifications for authenticated user", async () => {
      const caller = appRouter.createCaller(createUserContext());
      const result = await caller.notifications.list();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe("notifications.unreadCount", () => {
    it("requires authentication", async () => {
      const caller = appRouter.createCaller(createUnauthContext());
      await expect(caller.notifications.unreadCount()).rejects.toThrow();
    });

    it("returns count object for authenticated user", async () => {
      const caller = appRouter.createCaller(createUserContext());
      const result = await caller.notifications.unreadCount();
      expect(result).toHaveProperty("count");
      expect(typeof result.count).toBe("number");
    });
  });

  describe("notifications.markAllRead", () => {
    it("requires authentication", async () => {
      const caller = appRouter.createCaller(createUnauthContext());
      await expect(caller.notifications.markAllRead()).rejects.toThrow();
    });

    it("returns success for authenticated user", async () => {
      const caller = appRouter.createCaller(createUserContext());
      const result = await caller.notifications.markAllRead();
      expect(result).toEqual({ success: true });
    });
  });

  describe("admin.sendNotification", () => {
    it("requires admin role", async () => {
      const caller = appRouter.createCaller(createUserContext());
      await expect(
        caller.admin.sendNotification({
          userId: 0,
          title: "Test",
          message: "Test message",
          type: "info",
        })
      ).rejects.toThrow();
    });

    it("allows admin to send broadcast notification", async () => {
      const caller = appRouter.createCaller(createAdminContext());
      const result = await caller.admin.sendNotification({
        userId: 0,
        title: "System Update",
        message: "New features available",
        type: "system",
      });
      expect(result).toEqual({ success: true });
    });

    it("allows admin to send targeted notification", async () => {
      const caller = appRouter.createCaller(createAdminContext());
      const result = await caller.admin.sendNotification({
        userId: 2,
        title: "KYC Approved",
        message: "Your identity has been verified",
        type: "kyc",
      });
      expect(result).toEqual({ success: true });
    });

    it("validates required fields", async () => {
      const caller = appRouter.createCaller(createAdminContext());
      await expect(
        caller.admin.sendNotification({
          userId: 0,
          title: "",
          message: "Test",
          type: "info",
        })
      ).rejects.toThrow();
    });
  });

  describe("admin.listNotifications", () => {
    it("requires admin role", async () => {
      const caller = appRouter.createCaller(createUserContext());
      await expect(caller.admin.listNotifications()).rejects.toThrow();
    });

    it("returns list for admin", async () => {
      const caller = appRouter.createCaller(createAdminContext());
      const result = await caller.admin.listNotifications();
      expect(Array.isArray(result)).toBe(true);
    });
  });
});
