import "dotenv/config";
import { validateEnv } from "./env";
validateEnv();
import { validatePgConnection, deleteExpiredPgSessions } from "../pgDb";
validatePgConnection()
  .then(() => deleteExpiredPgSessions())
  .then((n) => {
    if (n > 0) console.log(`[Sessions] Removed ${n} expired session(s) at startup.`);
  })
  .catch((err) => {
    console.error("[Startup] PostgreSQL connection failed:", err.message);
  });

const SESSION_CLEANUP_INTERVAL_MS = 60 * 60 * 1000;
setInterval(async () => {
  try {
    const n = await deleteExpiredPgSessions();
    if (n > 0) console.log(`[Sessions] Removed ${n} expired session(s).`);
  } catch (err: any) {
    console.error("[Sessions] Cleanup error:", err.message);
  }
}, SESSION_CLEANUP_INTERVAL_MS).unref();
import express from "express";
import type { Request, Response, NextFunction } from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";

// Origins from Capacitor/Ionic mobile shells that are allowed to send
// authenticated cross-site requests to the API.
const ALLOWED_NATIVE_ORIGINS = new Set([
  "capacitor://localhost",
  "ionic://localhost",
  "https://localhost",
  "http://localhost",
]);

/**
 * Origin guard middleware — blocks cross-site state-changing requests that do
 * not come from a trusted origin.
 *
 * Browsers always set the `Origin` header on cross-site POST requests (the
 * vector used by cross-site logout CSRF attacks). Requests with no `Origin`
 * are either same-origin browser requests or non-browser clients (mobile SDK,
 * server-to-server), which are safe to allow through.
 *
 * Allowed origins:
 *   1. No `Origin` header — same-origin or non-browser.
 *   2. The app's own origin (reconstructed from the inbound request).
 *   3. Known Capacitor / Ionic native-shell origins.
 *
 * Everything else receives 403 so that cross-site HTML forms, iframes, and
 * similar CSRF vectors cannot trigger mutations even when session cookies are
 * sent cross-site (SameSite=None).
 */
function originGuard(req: Request, res: Response, next: NextFunction) {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
    return next();
  }

  const origin = req.headers["origin"];

  if (!origin) {
    return next();
  }

  // Reconstruct the app's own origin from the inbound request so this works
  // across all environments (dev, prod, Replit preview) without extra config.
  const protocol = req.protocol === "https" ||
    (req.headers["x-forwarded-proto"] ?? "").toString().split(",")[0].trim() === "https"
      ? "https"
      : "http";
  const host = (req.headers["x-forwarded-host"] as string | undefined) ?? req.headers["host"] ?? "";
  const appOrigin = `${protocol}://${host}`;

  if (origin === appOrigin || ALLOWED_NATIVE_ORIGINS.has(origin)) {
    return next();
  }

  res.status(403).json({ error: "Forbidden: invalid request origin" });
}

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  // Trust the first upstream proxy hop so req.ip reflects the real client IP
  // (Replit, nginx, load balancers) rather than the proxy's address.
  // This is required for the login rate limiter to key on real client IPs.
  app.set("trust proxy", 1);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  registerStorageProxy(app);
  // tRPC API — originGuard runs first to block cross-site CSRF mutations.
  app.use("/api/trpc", originGuard);
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // Error-handling middleware MUST be registered after all routes (including the
  // Vite/static catch-all) so it can catch malformed URI sequences thrown during
  // route param decoding (e.g. un-replaced %VAR% template literals in URLs).
  app.use((err: Error, _req: import("express").Request, res: import("express").Response, next: import("express").NextFunction) => {
    if (err instanceof URIError) {
      res.status(400).send("Bad Request: malformed URL");
      return;
    }
    next(err);
  });

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);
