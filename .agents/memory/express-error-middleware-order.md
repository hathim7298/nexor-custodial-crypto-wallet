---
name: Express error middleware order
description: Express error-handling middleware only catches errors thrown by layers registered before it; placement matters
---

Express error-handling middleware (the 4-arg `(err, req, res, next)` form) only catches errors thrown by route/middleware layers that were registered BEFORE it in the stack.

In this app the URIError (from decoding malformed URL params like un-replaced `%VAR%` tokens) is thrown inside the Vite/static catch-all route (`app.use("*", ...)` registered by setupVite/serveStatic). So the URIError handler MUST be registered AFTER the setupVite/serveStatic block, or it never executes and Express's default finalhandler responds instead.

**Why:** A first attempt registered the handler before setupVite/serveStatic; it was dead code (finalhandler returned the error with a stack trace in dev). Verified by curling a malformed path and checking for the custom 400 body.

**How to apply:** Register catch-all error handlers as the very last `app.use` in server startup, after all route registration including the SPA/static fallback.
